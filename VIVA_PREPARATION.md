# Viva Preparation Guide – RoadSafe India

Simple, direct answers you can use to explain **RoadSafe India** to your teacher during your college mini-project viva.

---

### 1. What is RoadSafe India?
RoadSafe India is a full-stack Machine Learning web application that analyzes official Indian road accident statistics across 36 States and Union Territories (2019–2024 and 1970–2024) and lets users interactively explore trends, predict accident counts, classify high/low accident-volume risk, cluster states, and compare 12 ML algorithms.

### 2. Why did we select this project?
Road accidents are a major public safety challenge in India (over 4.8 lakh accidents and 1.77 lakh deaths in 2024). This topic allowed us to work with genuine, verifiable Government of India data while applying all 12 Machine Learning algorithms from our semester practicals (Regression, Classification, and Clustering) to a meaningful real-world problem.

### 3. Where did we get the dataset?
We extracted the dataset directly from the official **Ministry of Road Transport and Highways (MoRTH)** annual publications (*Road Accidents in India – 2022* and *Road Accidents in India – 2024* from `morth.gov.in`) and verified totals against official `data.gov.in` / PIB disclosures. We did not invent or fabricate any statistics.

### 4. What is data preprocessing?
Data preprocessing means cleaning raw data before feeding it to ML models. In our project (`data_cleaning.py`), we:
- Kept the raw PDFs and extracted raw CSVs untouched.
- Standardized state/UT names (e.g., `Jammu & Kashmir` to `Jammu and Kashmir`).
- Handled the 2020 merger of *Daman & Diu* and *Dadra & Nagar Haveli* consistently.
- Handled *Ladakh*'s pre-2021 missing rows honestly (when it was reported inside J&K).
- Created lag-1 prior-year features (`prev_accidents`, `prev_killed`, etc.) and scaled features strictly on training data inside scikit-learn `Pipeline`s to prevent data leakage.

### 5. Why did we use 12 algorithms?
Our ML practical syllabus covers 12 core algorithms across Regression (3), Classification (7), and Clustering (2). Implementing all 12 in one unified project lets us compare how linear, polynomial, distance-based, margin-based, probabilistic, tree-based, and unsupervised algorithms behave on the same domain data.

### 6. What is Linear Regression?
Linear Regression predicts a continuous numeric value by fitting a straight-line weighted sum of input features (`y = w1*x1 + ... + b`). In RoadSafe India, it predicts next year's state road accidents using prior-year accident, fatality, injury, severity, and population features, achieving **R² = 0.9944** and **MAE = 797.21** on the 2023–2024 test set.

### 7. What is Logistic Regression?
Despite its name, Logistic Regression is a **classification** algorithm. It applies the sigmoid function to a linear combination of features to output a probability between 0 and 1, classifying each state-year record into **High-Risk** or **Low-Risk**.

### 8. What is PCA?
PCA (**Principal Component Analysis**) is an unsupervised dimensionality reduction technique. It converts correlated standardized features into fewer uncorrelated orthogonal components (PC1, PC2) that preserve most of the variance. In our project, 2 principal components capture **81.82%** of the feature variance before Logistic Regression.

### 9. What is KNN?
KNN (**K-Nearest Neighbors**) classifies a new data point by looking at the `K` (here `K=5`) closest training points in feature space and taking a majority vote. We implemented both **KNN without Scaling** (97.22% accuracy) and **KNN with StandardScaler** (91.67% accuracy) to show how feature scaling changes distance weights.

### 10. What is SVM?
SVM (**Support Vector Machine**) finds the optimal decision boundary (hyperplane) that maximizes the margin between classes (**SVC** for classification) or fits a margin-based tube around continuous targets (**SVR** for regression). Using an RBF kernel allows SVM/SVR to learn non-linear patterns.

### 11. What is Naive Bayes?
Gaussian Naive Bayes is a probabilistic classifier based on **Bayes' Theorem**. It assumes input features are conditionally independent given the class label and models each numeric feature with a Gaussian (normal) distribution. It is very fast and achieved **94.44% accuracy** on our test set.

### 12. What is a Decision Tree?
A Decision Tree classifies data by asking a sequence of simple if-else questions on feature thresholds (for example, `prev_accidents <= 5374.5`), choosing splits that minimize Gini impurity. We used `max_depth=3` so the tree remains easy to visualize and interpret, reaching **95.83% accuracy**.

### 13. What is K-Means?
K-Means is an unsupervised clustering algorithm that groups unlabeled data into `K` clusters by iteratively: (1) initializing `K` centroids, (2) assigning each point to its nearest centroid using Euclidean distance, and (3) updating centroids to the mean of assigned points until convergence. We wrote **K-Means from scratch using only NumPy** and also ran scikit-learn K-Means.

### 14. What is the Elbow Method?
The Elbow Method helps choose the best number of clusters `K` in K-Means. We run K-Means for `K = 1` to `10` and plot the **Inertia / WCSS** (Within-Cluster Sum of Squares). The point where the curve bends like an elbow and flattens out (`K = 3` in our project) indicates a good trade-off between compact clusters and simplicity.

### 15. What is the difference between classification and regression?
- **Regression** predicts a **continuous number** (e.g., predicting `36,972` road accidents), evaluated using MAE, MSE, RMSE, and R².
- **Classification** predicts a **discrete category** (e.g., `High-Risk` or `Low-Risk`), evaluated using Accuracy, Precision, Recall, F1-score, and a Confusion Matrix.

### 16. What is overfitting?
Overfitting happens when a model memorizes noise or fluctuations in the training data instead of learning the general pattern—so it gets a very high training score but performs poorly on unseen test data. For example, in Polynomial Regression, Degree 4 achieves `Train R² = 0.9884` while performing slightly worse on unseen test data than Degree 3.

### 17. What is accuracy?
Accuracy is the fraction of total predictions that a classifier gets right: `(True Positives + True Negatives) / Total Predictions`. When classes are imbalanced, accuracy alone can be misleading, so we also report Precision, Recall, and F1-Score.

### 18. What is a confusion matrix?
A confusion matrix is a `2 × 2` table comparing **Actual** vs **Predicted** classes. It shows:
- **True Negatives (TN):** Low-Risk correctly predicted as Low-Risk
- **False Positives (FP):** Low-Risk wrongly predicted as High-Risk
- **False Negatives (FN):** High-Risk wrongly predicted as Low-Risk
- **True Positives (TP):** High-Risk correctly predicted as High-Risk

### 19. What are the limitations of our project?
1. **Small sample size:** State-level annual data across 2019–2024 gives 214 total records (178 lag-1 supervised rows), which limits complex model tuning and causes higher relative variance on tiny UTs.
2. **COVID-19 anomaly:** Lockdowns in 2020–2021 caused a sharp temporary drop in accidents (`3,72,181` in 2020), which affects time-series trend extrapolation (seen in Polynomial Regression test R² = -0.8118).
3. **Coarse granularity:** Annual state totals do not capture road geometry, time of day, weather conditions, or district-level black spots.
4. **Statistical risk label:** Our High-Risk / Low-Risk label is based on a training-median accident count threshold (`5,328`), not an official government safety rating.
