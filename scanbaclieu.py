import requests
import pandas as pd
import time
from geopy.geocoders import Nominatim
from geopy.extra.rate_limiter import RateLimiter

# --- KHỞI TẠO DỊCH VỤ REVERSE GEOCODING ---
# Cần có user_agent tùy chỉnh theo quy định của Nominatim
geolocator = Nominatim(user_agent="my-student-project-app/1.0")
# Giới hạn tốc độ: 1 yêu cầu/giây để không bị khóa IP
reverse = RateLimiter(geolocator.reverse, min_delay_seconds=1)


def lay_dia_chi_tu_toa_do(lat, lon):
    """
    Sử dụng Nominatim để biến tọa độ thành địa chỉ gần đúng.
    """
    try:
        location = reverse((lat, lon), language='vi', exactly_one=True)
        return location.address if location else "Không tìm thấy địa chỉ"
    except Exception as e:
        # print(f"Lỗi geocoding: {e}")
        return "Lỗi khi tìm địa chỉ"


def quet_du_lieu_osm_chia_nho(ten_tinh, loai_dia_diem):
    """
    Hàm này quét MỘT loại địa điểm và tự động tìm địa chỉ từ tọa độ.
    """
    tag_key, tag_value = loai_dia_diem
    print(f"--- Đang quét loại hình: {tag_key}={tag_value} ---")

    overpass_query = f"""
        [out:json][timeout:180];
        area["name"="Tỉnh {ten_tinh}"]->.searchArea;
        (
          node["{tag_key}"="{tag_value}"](area.searchArea);
          way["{tag_key}"="{tag_value}"](area.searchArea);
          relation["{tag_key}"="{tag_value}"](area.searchArea);
        );
        out center;
    """
    
    overpass_url = "https://overpass-api.de/api/interpreter"
    
    try:
        response = requests.post(overpass_url, data={'data': overpass_query}, timeout=180)
        response.raise_for_status()
        data = response.json()
        
        locations = []
        elements = data.get('elements', [])
        
        print(f"Tìm thấy {len(elements)} đối tượng. Bắt đầu xử lý và tìm địa chỉ...")
        
        for element in elements:
            tags = element.get('tags', {})
            name = tags.get('name', 'N/A')
            
            lat, lon = (0, 0)
            if 'lat' in element and 'lon' in element:
                lat, lon = element['lat'], element['lon']
            elif 'center' in element:
                lat, lon = element['center']['lat'], element['center']['lon']
            
            if name != 'N/A' and lat != 0:
                print(f"Đang tìm địa chỉ cho: {name}...")
                # GỌI HÀM LẤY ĐỊA CHỈ TỪ TỌA ĐỘ
                dia_chi = lay_dia_chi_tu_toa_do(lat, lon)

                locations.append({
                    'ten_dia_diem': name,
                    'dia_chi': dia_chi,
                    'vĩ_độ': lat,
                    'kinh_độ': lon,
                    'loại_hình': f"{tag_key}={tags.get(tag_key)}",
                    'toan_bo_tags': str(tags)
                })
        
        return pd.DataFrame(locations)

    except requests.exceptions.RequestException as e:
        print(f"🔥 Lỗi khi quét loại hình {tag_key}={tag_value}: {e}")
        return pd.DataFrame()

# --- KHU VỰC ĐIỀU KHIỂN ---
if __name__ == "__main__":
    tinh_can_quet = "Cao Bằng"
    
    cac_loai_dia_diem = [
        ("tourism", "attraction"),
        ("tourism", "viewpoint"),
        ("tourism", "museum"),
        ("natural", "waterfall"),
        ("natural", "peak"),
        ("natural", "cave_entrance"),
        ("historic", "*")
    ]
    
    print(f"🗺️ Bắt đầu quy trình quét 'chia để trị' cho tỉnh {tinh_can_quet}...")
    
    danh_sach_ket_qua = []
    
    for loai_hinh in cac_loai_dia_diem:
        df_tam = quet_du_lieu_osm_chia_nho(tinh_can_quet, loai_hinh)
        
        if not df_tam.empty:
            danh_sach_ket_qua.append(df_tam)
            
        print("...Nghỉ 5 giây trước khi quét loại hình tiếp theo...\n")
        time.sleep(5)

    if danh_sach_ket_qua:
        df_final = pd.concat(danh_sach_ket_qua, ignore_index=True)
        df_final.drop_duplicates(subset=['ten_dia_diem', 'vĩ_độ', 'kinh_độ'], inplace=True)
        
        print(f"\n📊 Tổng cộng tìm thấy {len(df_final)} địa điểm duy nhất.")
        
        file_name_tinh = tinh_can_quet.lower().replace(' ', '_')
        output_filename = f"osm_dulieu_{file_name_tinh}_final_co_diachi.csv"
        df_final.to_csv(output_filename, index=False, encoding='utf-8-sig')
        
        print(f"💾 Dữ liệu đã được lưu thành công vào file '{output_filename}'")
        print("🎉 Hoàn thành!")
    else:
        print("⚠️ Không tìm thấy bất kỳ địa điểm nào sau khi quét tất cả các loại hình.")