"""Medication stack consolidation service preserving source provenance."""

from uuid import UUID, uuid4

from app.core.errors import AuthorizationError, NotFoundError, ValidationAppError
from app.repositories.base import (
    MedicationRepositoryProtocol,
    SourceRepositoryProtocol,
    StackRepositoryProtocol,
)
from app.schemas.common import MedicationStatus, NormalizationStatus
from app.schemas.medication import IngredientComponent
from app.schemas.stack import MedicationStackRecord, StackEntrySnapshot


class StackService:
    """Consolidate patient medication entries into reproducible stacks."""

    def __init__(
        self,
        source_repo: SourceRepositoryProtocol,
        medication_repo: MedicationRepositoryProtocol,
        stack_repo: StackRepositoryProtocol,
    ) -> None:
        self._source_repo = source_repo
        self._medication_repo = medication_repo
        self._stack_repo = stack_repo

    def create_stack(
        self,
        patient_id: UUID,
        prescription_item_ids: list[UUID],
        stack_label: str | None = None,
        previous_stack_id: UUID | None = None,
        trigger_source_id: UUID | None = None,
    ) -> MedicationStackRecord:
        """Create a source-aware stack without merging distinct entries."""
        if not prescription_item_ids:
            raise ValidationAppError(
                message="At least one prescription_item_id is required to build a stack.",
                code="EMPTY_STACK_INPUT",
            )

        if previous_stack_id is not None:
            prior = self._stack_repo.get_stack(previous_stack_id)
            if prior is None:
                raise NotFoundError(
                    f"Previous stack {previous_stack_id} was not found."
                )
            if prior.patient_id != patient_id:
                raise AuthorizationError(
                    message="Previous stack belongs to a different patient.",
                    code="CROSS_PATIENT_STACK",
                )

        if trigger_source_id is not None:
            trig = self._source_repo.get_source(trigger_source_id)
            if trig is None:
                raise NotFoundError(
                    f"Trigger source {trigger_source_id} was not found."
                )
            if trig.patient_id != patient_id:
                raise AuthorizationError(
                    message="Trigger source belongs to a different patient.",
                    code="CROSS_PATIENT_SOURCE",
                )

        seen_ids: set[UUID] = set()
        entries: list[StackEntrySnapshot] = []
        included_count = 0
        excluded_count = 0

        for item_id in prescription_item_ids:
            if item_id in seen_ids:
                continue
            seen_ids.add(item_id)

            item = self._medication_repo.get_item(item_id)
            if item is None:
                raise NotFoundError(f"Prescription item {item_id} was not found.")
            if item.patient_id != patient_id:
                raise AuthorizationError(
                    message=(
                        f"Prescription item {item_id} does not belong to patient {patient_id}."
                    ),
                    code="CROSS_PATIENT_ITEM",
                )
            if item.is_superseded:
                raise ValidationAppError(
                    message=f"Superseded extraction item {item_id} cannot be stacked.",
                    code="SUPERSEDED_ITEM",
                )

            source = self._source_repo.get_source(item.source_id)
            if source is None:
                raise NotFoundError(f"Source {item.source_id} was not found.")

            canonical = (
                self._medication_repo.get_canonical_medication(item.medication_id)
                if item.medication_id is not None
                else None
            )

            exclusion_reason = self._determine_exclusion_reason(item)
            included = exclusion_reason is None
            if included:
                included_count += 1
            else:
                excluded_count += 1

            resolved_active_ingredient = (
                canonical.active_ingredient
                if canonical
                else item.active_ingredient_extracted
            )
            if item.ingredient_components:
                resolved_components = list(item.ingredient_components)
            elif (
                item.strength_value is not None
                and item.strength_unit
                and resolved_active_ingredient
            ):
                resolved_components = [
                    IngredientComponent(
                        active_ingredient=resolved_active_ingredient,
                        strength_value=item.strength_value,
                        strength_unit=item.strength_unit,
                    )
                ]
            elif canonical and canonical.ingredient_components:
                resolved_components = list(canonical.ingredient_components)
            else:
                resolved_components = []

            entries.append(
                StackEntrySnapshot(
                    prescription_item_id=item.id,
                    source_id=source.id,
                    source_type=source.source_type,
                    source_label=source.source_label,
                    prescriber_label=source.prescriber_label,
                    prescription_date=source.prescription_date,
                    source_text=item.source_text,
                    brand_name=item.brand_name,
                    medication_id=item.medication_id,
                    active_ingredient=resolved_active_ingredient,
                    active_ingredients=(
                        list(canonical.active_ingredients)
                        if canonical
                        else (
                            [item.active_ingredient_extracted]
                            if item.active_ingredient_extracted
                            else []
                        )
                    ),
                    ingredient_components=resolved_components,
                    normalization_status=item.normalization_status,
                    normalization_source_id=item.normalization_source_id,
                    strength_value=(
                        item.strength_value
                        if item.strength_value is not None
                        else (canonical.strength_value if canonical else None)
                    ),
                    strength_unit=(
                        item.strength_unit
                        if item.strength_unit
                        else (canonical.strength_unit if canonical else None)
                    ),
                    strength_text=item.strength_text,
                    dose_text=item.dose_text,
                    frequency_text=item.frequency_text,
                    duration_text=item.duration_text,
                    route_text=item.route_text,
                    timing_text=item.timing_text,
                    status=item.status,
                    needs_confirmation=item.needs_confirmation,
                    uncertainty_reasons=list(item.uncertainty_reasons),
                    confirmed_at=item.confirmed_at,
                    included_in_evaluation=included,
                    exclusion_reason=exclusion_reason,
                )
            )

        stack = MedicationStackRecord(
            id=uuid4(),
            patient_id=patient_id,
            previous_stack_id=previous_stack_id,
            trigger_source_id=trigger_source_id,
            stack_label=stack_label,
            included_items=included_count,
            excluded_uncertain_items=excluded_count,
            entries=entries,
        )
        return self._stack_repo.save_stack(stack)

    @staticmethod
    def _determine_exclusion_reason(item) -> str | None:
        """Return explicit exclusion reason if item is not eligible for definitive rules."""
        reasons: list[str] = []
        if item.needs_confirmation:
            reasons.append("needs_confirmation")
        if item.status == MedicationStatus.UNCERTAIN:
            reasons.append("status_uncertain")
        if item.normalization_status != NormalizationStatus.VERIFIED:
            reasons.append(f"normalization_{item.normalization_status.value}")
        return ", ".join(reasons) if reasons else None

    def get_stack(self, stack_id: UUID) -> MedicationStackRecord:
        """Retrieve a consolidated stack by ID."""
        stack = self._stack_repo.get_stack(stack_id)
        if stack is None:
            raise NotFoundError(f"Medication stack {stack_id} was not found.")
        return stack

    def list_stacks(self, patient_id: UUID) -> list[MedicationStackRecord]:
        """List chronological stack progression for a patient."""
        return self._stack_repo.list_stacks_for_patient(patient_id)
