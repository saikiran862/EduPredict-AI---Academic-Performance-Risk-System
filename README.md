Counterfactual AI for Student Academic Risk Mitigation and Personalized Intervention at KG Reddy College

Project Overview

Counterfactual AI for Student Academic Risk Mitigation and Personalized Intervention is an AI-powered academic support system designed to predict student academic performance, identify students at academic risk, explain the factors influencing their performance and recommend personalized interventions for improvement.

The system analyzes student academic information such as attendance, assignment marks, internal marks, examination marks and daily study hours.

Unlike traditional academic prediction systems that only identify students who may be at risk, our proposed framework focuses on identifying possible improvements and recommending suitable academic interventions based on individual student requirements.

Problem Statement

Traditional academic monitoring systems mainly depend on manual evaluation and general academic recommendations. These approaches may not identify students' academic difficulties early or provide recommendations according to their individual weaknesses.

Students with different academic challenges may receive similar suggestions, even though their improvement requirements are different.

Therefore, an intelligent system is required to predict academic risk, explain the reasons behind it and recommend personalized actions to support students in improving their academic performance.

Objectives

- Predict students' future academic performance using machine learning.
- Identify students who may be at high, medium or low academic risk.
- Analyze the major factors influencing academic performance.
- Explain model predictions using Explainable AI.
- Identify possible changes required to achieve academic targets using counterfactual analysis.
- Generate personalized academic improvement recommendations.
- Learn from historical intervention and assessment outcomes.
- Estimate intervention-associated academic improvement.
- Optimize intervention selection according to students' available study time.
- Help faculty monitor student progress and provide timely academic support.

Key Features

1. Academic Performance Prediction

Uses machine learning to predict student academic performance based on academic and behavioral features.

2. Academic Risk Classification

Classifies students into:

- High Risk
- Medium Risk
- Low Risk

3. Explainable AI Using SHAP

Identifies the important academic factors influencing individual predictions, helping faculty understand why a student may be classified as at risk.

4. Counterfactual Analysis

Explores possible changes in academic factors that could help students reach their desired academic targets.

5. Personalized Learning Recommendations

Provides suggestions based on students' academic weaknesses, such as:

- Topic revision
- Practice tests
- Extra classes
- Doubt-clearing sessions
- Assignment improvement
- Mock examinations
- Faculty mentoring

6. Intervention History Learning

Maintains records of interventions assigned to students, their completion status and actual time spent.

7. Intervention Response Estimation

Uses historical intervention and assessment outcome information to estimate the improvement associated with different academic interventions.

8. Study-Time-Constrained Optimization

Selects suitable combinations of academic interventions based on estimated benefit and the student's available study time.

9. Progress Monitoring

Tracks intervention completion and subsequent academic performance to support continuous improvement.

10. Student and Faculty Dashboards

Student Dashboard

- View academic performance.
- View predicted percentage and risk level.
- Understand academic risk factors.
- View personalized recommendations.
- Monitor improvement plans.

Faculty Dashboard

- Monitor student academic performance.
- Identify students at academic risk.
- View prediction explanations.
- Assign academic interventions.
- Monitor intervention completion.
- Send parent notifications through email and SMS.

Algorithms and Techniques Used

Algorithm / Technique| Purpose
XGBoost| Academic performance prediction and risk classification
SHAP| Explainability of machine learning predictions
Counterfactual Analysis| Identifying possible changes to achieve academic targets
Bayesian Ridge Regression| Estimating intervention-associated improvement
0/1 Knapsack Optimization| Selecting interventions within study-time constraints
Data Preprocessing| Cleaning and preparing academic data
Rule-Based Recommendation| Generating academic improvement suggestions

Note: Bayesian Ridge Regression and 0/1 Knapsack are part of the proposed intervention-learning and optimization extension. Their implementation and evaluation should be updated here as development progresses.

System Workflow

1. Collect student academic data.
2. Preprocess and prepare the dataset.
3. Apply the XGBoost model to predict academic performance and risk.
4. Use SHAP to explain the important risk factors.
5. Apply counterfactual analysis to explore possible improvements.
6. Generate personalized academic recommendations.
7. Record assigned interventions and completion information.
8. Estimate intervention-associated improvement using historical outcomes.
9. Optimize intervention selection according to available study time.
10. Monitor student progress and subsequent academic results.

Dataset Description

The system uses student academic information with features such as:

Feature| Description
Student Roll Number| Unique student identifier
Student Name| Student name
Attendance| Attendance percentage
Assignment Marks| Marks obtained in assignments
Internal Marks| Internal examination marks
Academic Marks| Academic or examination performance
Study Hours| Current daily study hours
Recommended Study Hours| Suggested daily study hours
Risk Level| Academic risk category

Additional datasets for the proposed research extension include:

Intervention History

- Student ID
- Subject
- Intervention type
- Assigned date
- Assigned duration
- Completion status
- Actual time spent

Intervention Outcomes

- Previous assessment marks
- Subsequent assessment marks
- Marks improvement
- Assessment interval
- Student feedback

Historical intervention outcomes must be collected from actual records. They should not be fabricated for model training.

Technology and Tools

- Development Environment: Google AI Studio
- Programming and AI: Python and machine learning tools, as applicable to the implementation
- Machine Learning: XGBoost
- Explainable AI: SHAP
- Intervention Response Estimation: Bayesian Ridge Regression (proposed extension)
- Optimization: 0/1 Knapsack (proposed extension)
- Dataset Format: Excel / CSV
- Application Interface: Student and Faculty Dashboards

Update this section with the exact libraries, frameworks, database and deployment tools used in the final implementation.

Research Novelty

The proposed research framework focuses on three major contributions:

1. Intervention History Learning

Uses previous intervention records and completion information to understand student academic support patterns.

2. Intervention Response Estimation

Estimates intervention-associated improvement using historical student intervention and assessment outcomes.

3. Study-Time-Constrained Optimization

Selects suitable interventions by maximizing estimated academic benefit within the student's available study-time budget.

The overall goal is to move beyond academic risk prediction towards personalized academic risk mitigation.

Expected Outcomes

- Early identification of students who may face academic difficulties.
- Better understanding of individual academic risk factors.
- Personalized academic improvement plans.
- More structured use of available study time.
- Improved faculty monitoring and student support.
- Data-driven evaluation of academic interventions.

Limitations

- Prediction performance depends on the quality and quantity of available academic data.
- Predicted academic performance is an estimate and not a guarantee.
- Intervention response estimation requires actual historical intervention and assessment outcome data.
- Observed improvement does not necessarily establish that an intervention caused the improvement.
- Further real-world evaluation is required to measure the effectiveness of the system.

Future Scope

- Integration with college ERP and Learning Management Systems.
- Mobile application development.
- Advanced student-specific intervention learning.
- Improved academic prediction using additional semester records.
- Automated academic progress notifications.
- Large-scale evaluation across multiple educational institutions.
- More advanced intervention scheduling and optimization.

Ethical Considerations and Data Privacy

Student academic information must be handled responsibly.

- Use authorized academic records.
- Obtain institutional approval and consent where required.
- Protect student information through secure storage and access control.
- Use pseudonymized student identifiers for research.
- Restrict academic records to authorized users.
- Do not treat AI predictions as the sole basis for academic decisions.

Project Institution

KG Reddy College of Engineering and Technology

Conclusion

Counterfactual AI for Student Academic Risk Mitigation and Personalized Intervention aims to provide an intelligent academic support framework that combines machine learning prediction, Explainable AI, counterfactual analysis and personalized intervention planning.

The proposed framework focuses not only on identifying students who may be academically at risk but also on exploring possible improvements and selecting suitable academic support activities according to individual requirements and available study time.

Our vision is to move from predicting academic risk to supporting meaningful academic improvement.
