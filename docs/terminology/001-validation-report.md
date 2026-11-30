# Validación de códigos clínicos (spec 001)

Reporte generado con `npm run validate-codes` contra `https://tx.fhir.org/r4` el 2026-11-30.

| key | system | code | status | official display | detail |
|---|---|---|---|---|---|
| blood-pressure | http://loinc.org | 85354-9 | valid | Blood pressure panel with all children optional |  |
| systolic-bp | http://loinc.org | 8480-6 | valid | Systolic blood pressure |  |
| diastolic-bp | http://loinc.org | 8462-4 | valid | Diastolic blood pressure |  |
| heart-rate | http://loinc.org | 8867-4 | valid | Heart rate |  |
| body-temperature | http://loinc.org | 8310-5 | valid | Body temperature |  |
| respiratory-rate | http://loinc.org | 9279-1 | valid | Respiratory rate |  |
| spo2 | http://loinc.org | 2708-6 | valid | Oxygen saturation in Arterial blood |  |
| spo2 | http://loinc.org | 59408-5 | valid | Oxygen saturation in Arterial blood by Pulse oximetry |  |
| body-height | http://loinc.org | 8302-2 | valid | Body height |  |
| body-weight | http://loinc.org | 29463-7 | valid | Body weight |  |
| bmi | http://loinc.org | 39156-5 | valid | Body mass index (BMI) [Ratio] |  |
| hemoglobin | http://loinc.org | 718-7 | valid | Hemoglobin [Mass/volume] in Blood |  |
| hematocrit | http://loinc.org | 4544-3 | valid | Hematocrit [Volume Fraction] of Blood by Automated count |  |
| glucose | http://loinc.org | 2345-7 | valid | Glucose [Mass/volume] in Serum or Plasma |  |
| glucose | http://loinc.org | 2339-0 | valid | Glucose [Mass/volume] in Blood |  |
| creatinine | http://loinc.org | 2160-0 | valid | Creatinine [Mass/volume] in Serum or Plasma |  |
| creatinine | http://loinc.org | 38483-4 | valid | Creatinine [Mass/volume] in Blood |  |
| hba1c | http://loinc.org | 4548-4 | valid | Hemoglobin A1c/Hemoglobin.total in Blood |  |
| total-cholesterol | http://loinc.org | 2093-3 | valid | Cholesterol [Mass/volume] in Serum or Plasma |  |
| hdl-cholesterol | http://loinc.org | 2085-9 | valid | Cholesterol in HDL [Mass/volume] in Serum or Plasma |  |
| ldl-cholesterol | http://loinc.org | 13457-7 | valid | Cholesterol in LDL [Mass/volume] in Serum or Plasma by calculation |  |
| ldl-cholesterol | http://loinc.org | 18262-6 | valid | Cholesterol in LDL [Mass/volume] in Serum or Plasma by Direct assay |  |
| triglycerides | http://loinc.org | 2571-8 | valid | Triglyceride [Mass/volume] in Serum or Plasma |  |
| hypertension | http://snomed.info/sct | 38341003 | valid | Hypertensive disorder |  |
| essential-hypertension | http://snomed.info/sct | 59621000 | valid | Essential hypertension |  |
| diabetes-type-2 | http://snomed.info/sct | 44054006 | valid | Type 2 diabetes mellitus |  |
| sleep-apnea | http://snomed.info/sct | 73430006 | valid | Sleep apnea |  |
| obstructive-sleep-apnea | http://snomed.info/sct | 78275009 | valid | Obstructive sleep apnea syndrome |  |
| pregnancy | http://snomed.info/sct | 77386006 | valid | Pregnancy |  |
| heart-failure | http://snomed.info/sct | 84114007 | valid | Heart failure |  |
| epilepsy | http://snomed.info/sct | 84757009 | valid | Epilepsy |  |
| anemia | http://snomed.info/sct | 271737000 | valid | Anemia |  |
| obesity | http://snomed.info/sct | 414916001 | valid | Obesity |  |
| lisinopril | http://www.nlm.nih.gov/research/umls/rxnorm | 314076 | valid | lisinopril 10 MG Oral Tablet |  |
| lisinopril | http://www.whocc.no/atc | C09AA03 | valid | lisinopril |  |
| amlodipine | http://www.nlm.nih.gov/research/umls/rxnorm | 308136 | valid | amlodipine 2.5 MG Oral Tablet |  |
| amlodipine | http://www.whocc.no/atc | C08CA01 | valid | amlodipine |  |
| metoprolol-succinate | http://www.nlm.nih.gov/research/umls/rxnorm | 866412 | valid | 24 HR metoprolol succinate 100 MG Extended Release Oral Tablet |  |
| metoprolol-succinate | http://www.whocc.no/atc | C07AB02 | valid | metoprolol |  |
| simvastatin | http://www.nlm.nih.gov/research/umls/rxnorm | 312961 | valid | simvastatin 20 MG Oral Tablet |  |
| simvastatin | http://www.whocc.no/atc | C10AA01 | valid | simvastatin |  |
| hydrochlorothiazide | http://www.nlm.nih.gov/research/umls/rxnorm | 310798 | valid | hydrochlorothiazide 25 MG Oral Tablet |  |
| hydrochlorothiazide | http://www.whocc.no/atc | C03AA03 | valid | hydrochlorothiazide |  |

valid: 43 · invalid: 0 · unverifiable: 0

## Correcciones realizadas

Ningún código resultó inválido. Se corrigieron 4 displays locales que diferían del oficial:

| key | código | antes | después |
|---|---|---|---|
| hypertension | 38341003 | Hypertensive disorder, systemic arterial | Hypertensive disorder |
| diabetes-type-2 | 44054006 | Diabetes mellitus type 2 | Type 2 diabetes mellitus |
| pregnancy | 77386006 | Pregnant | Pregnancy |
| metoprolol-succinate | 866412 | metoprolol succinate 100 MG Extended Release Oral Tablet | 24 HR metoprolol succinate 100 MG Extended Release Oral Tablet |
