import pandas as pd

# 🔹 Đường dẫn (chỉnh theo môi trường bạn nha)
input_path = "/mnt/d/Khoaluantotnghiep-2025/export_csv/dbo.hotels.csv"
output_path = "/mnt/d/Khoaluantotnghiep-2025/export_csv/dbo.hotels_cleaned.csv"

# 🔹 Đọc file CSV (phân cách là ;)
df = pd.read_csv(input_path, sep=';')

# 1️⃣ Xoá các dòng có tên là "Unnamed Hotel"
df = df[df['name'].str.strip().str.lower() != 'unnamed hotel']

# 2️⃣ Xoá trùng tên, giữ lại dòng đầu tiên
df = df.drop_duplicates(subset=['name'], keep='first')

# 3️⃣ Xoá dòng nào không có địa chỉ (nếu có)
df = df[df['address'].notna() & (df['address'].str.strip() != '')]

# 4️⃣ Đánh lại hotel_id theo thứ tự 1 → n
df = df.reset_index(drop=True)
df['hotel_id'] = df.index + 1

# 5️⃣ Ghi file mới
df.to_csv(output_path, sep=';', index=False)

print("✅ File cleaned saved to:", output_path)
print("Tổng số dòng sau khi làm sạch:", len(df))
