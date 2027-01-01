{\rtf1\ansi\ansicpg1252\cocoartf2908
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fmodern\fcharset0 Courier;}
{\colortbl;\red255\green255\blue255;\red0\green0\blue0;}
{\*\expandedcolortbl;;\cssrgb\c0\c0\c0;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\deftab720
\pard\pardeftab720\partightenfactor0

\f0\fs26 \cf0 \expnd0\expndtw0\kerning0
\outl0\strokewidth0 \strokec2 # The Third Prescription\
## Medication Safety Rule Specification\
\
### 1. Purpose\
Detect potential medication risks caused by combining prescriptions from multiple healthcare providers.\
\
### 2. Detection Categories\
- Duplicate active ingredients\
- Cumulative daily medication exposure\
- Multi-agent medication concerns\
- Medication timing conflicts\
- Missing or uncertain medication information\
\
### 3. Safety Requirements\
- Never declare a medication combination safe without sufficient evidence.\
- Never recommend stopping, starting or changing medication.\
- Flag unclear information for human confirmation.\
- Preserve the original prescription source.\
- Show the evidence behind every finding.\
\
### 4. Rule Evaluation\
Every safety rule must contain:\
- Rule ID\
- Medication or active ingredients involved\
- Required patient context\
- Evaluation logic\
- Units and time window\
- Evidence source\
- Limitations\
- Rule version\
\
### 5. Output Categories\
- Potential concern detected\
- No configured rule triggered\
- Insufficient information\
- Needs clinician review\
\
### 6. AI Safety\
AI extracts prescription information.\
A deterministic backend evaluates medication rules.\
AI must never invent clinical thresholds or safety conclusions.\
\
### 7. Auditability\
Every finding must preserve:\
- Original medication entries\
- Source prescriptions\
- Calculation details\
- Rule version\
- Evidence references\
- Uncertainty information\
\
### 8. Clinical Disclaimer\
This application is informational only.\
It does not replace professional clinical judgment.\
}