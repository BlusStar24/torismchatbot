import pandas as pd, os

files = [
    "dbo.provinces.csv",
    "dbo.activities.csv",
    "dbo.countries.csv",
    "dbo.destinations.csv",
    "dbo.festivals.csv",
    "dbo.hotels.csv"
]

for f in files:
    path = f"/mnt/data/{f}"
    try:
        df = pd.read_csv(path, sep=";", dtype=str, encoding="utf-8-sig").fillna("")
        df.columns = df.columns.str.strip()
        new_path = f"/mnt/data/{os.path.splitext(f)[0]}_clean.csv"
        df.to_csv(new_path, sep=",", encoding="utf-8", index=False)
        print(f"✅ Cleaned {f} → {new_path}")
    except Exception as e:
        print(f"❌ {f} lỗi: {e}")
