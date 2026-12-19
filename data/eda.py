import pandas as pd 

df1 = pd.read_json("data/eu_indicators.json")
df2 = pd.read_json("data/metadata.json")

print("dimenzije (vrstice, stolpci): ", df1.shape)
print("\nStolpci in tipi podatkov:\n", df1.dtypes)
print("\nPrvih 10 vrstic:\n", df1.head(10))
print("\nManjkajoče vrednosti po stolpcih:\n", df1.isna().sum())
print("\nOsnovna statistika:\n", df1.describe(include="all"))

print("dimenzije (vrstice, stolpci): ", df2.shape)
print("\nStolpci in tipi podatkov:\n", df2.dtypes)
print("\nPrvih 10 vrstic:\n", df2.head(10))
print("\nManjkajoče vrednosti po stolpcih:\n", df2.isna().sum())
print("\nOsnovna statistika:\n", df2.describe(include="all"))