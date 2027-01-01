# The Third Prescription --- Evidence Sources Registry

> **Purpose:** Record the clinical references used to support
> medication-safety rules.
>
> **Safety boundary:** This registry is a preparation template, not a
> validated clinical knowledge base. Do not use it to make patient-care
> decisions. No medication threshold, interaction, or clinical
> conclusion should be added to the product until it has been checked
> against an authoritative, current source and reviewed by a qualified
> clinician.

## Source evaluation requirements

For every source, record:

-   Full title and issuing organization
-   URL or publication identifier
-   Publication date and date accessed
-   Relevant section, table, or page
-   Jurisdiction and population to which it applies
-   Evidence type and limitations
-   Which safety rule(s) it supports
-   Reviewer and review date

Prefer current, authoritative sources such as government health
agencies, official product information, recognized clinical guidelines,
and peer-reviewed primary literature. A search result snippet or an
AI-generated summary is not sufficient evidence.

## Evidence registry

  -----------------------------------------------------------------------------------------------------------------------
  Source ID Full     Issuing        URL /        Publication   Date       Relevant   Rule IDs    Limitations / Review
            source   organization / identifier   date          accessed   section /  supported   notes         status
            title    authors                                              page                                 
  --------- -------- -------------- ------------ ------------- ---------- ---------- ----------- ------------- ----------
  EVD-001                                                                                                      Not
                                                                                                               reviewed

  EVD-002                                                                                                      Not
                                                                                                               reviewed

  EVD-003                                                                                                      Not
                                                                                                               reviewed
  -----------------------------------------------------------------------------------------------------------------------

## Rule-to-evidence mapping

  --------------------------------------------------------------------------------
  Rule ID     Safety topic  Evidence    Exact        Required          Reviewer
                            source IDs  supporting   patient/context   
                                        section      conditions        
  ----------- ------------- ----------- ------------ ----------------- -----------
              Duplicate                                                
              active                                                   
              ingredients                                              

              Cumulative                                               
              exposure                                                 

              Multi-agent                                              
              medication                                               
              concerns                                                 

              Timing                                                   
              conflicts                                                
  --------------------------------------------------------------------------------

## Review checklist

-   [ ] Source is authoritative and applicable to the intended
    jurisdiction.
-   [ ] Source is current; updates and withdrawals have been checked.
-   [ ] Exact supporting section has been recorded.
-   [ ] Units, dose form, route, and time window are captured where
    relevant.
-   [ ] Patient-context requirements and contraindications are recorded.
-   [ ] Conflicting evidence and limitations are documented.
-   [ ] A qualified clinician has reviewed the proposed interpretation.
-   [ ] The rule is versioned and covered by tests before activation.

## Important implementation notes

1.  Keep source records separate from the application's safety rules.
2.  Never invent a source, quotation, dose ceiling, interaction, or
    evidence grade.
3.  Do not treat absence of a finding as proof that a medication
    combination is safe.
4.  If the available information is incomplete or ambiguous, return
    `insufficient_information` or `needs_confirmation`.
5.  Show the source, rule version, relevant calculation, and limitations
    alongside every finding.
6.  Use synthetic scenarios for demonstrations; do not enter real
    patient data into unapproved services.

## Change log

  Date   Change                              Author / reviewer
  ------ ----------------------------------- -------------------
         Initial registry template created   
