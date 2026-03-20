export type RegionName = "North" | "Central" | "South"

export interface VietnamProvince {
  id: string
  name: string
  region: RegionName
  imageUrl: string
  provinceId: number
}

const REGION_MAP: Record<number, RegionName> = {
  1: "North",
  2: "Central",
  3: "South",
}

const SLUG_OVERRIDES: Record<number, string> = {
  1: "hanoi",
  4: "quangninh",
  6: "haiphong",
  11: "ninh-binh",
  16: "sapa",
  31: "hue",
  32: "danang",
  33: "hoian",
  50: "hochiminh",
  52: "mekong",
  58: "phuquoc",
}

const CUSTOM_IMAGES: Record<string, string> = {
  "Hà Nội": "/hanoi-city-vietnam.jpg",
  "Hải Phòng": "/hai-phong-port-vietnam.jpg",
  "Quảng Ninh": "/ha-long-bay-limestone.jpg",
  "Lào Cai": "/sapa-mountains-terraced-rice-fields.jpg",
  "Ninh Bình": "/ninh-binh-karst-landscape.jpg",
  "Thừa Thiên Huế": "/hue-ancient-city-vietnam.jpg",
  "Quảng Nam": "/hoi-an-ancient-town-lanterns.jpg",
  "Đà Nẵng": "/da-nang-beach-golden-sand.jpg",
  "Hồ Chí Minh": "/ho-chi-minh-city-skyline.png",
  "Tiền Giang": "/mekong-delta-floating-markets.jpg",
  "Kiên Giang": "/phu-quoc-island-beach.jpg",
}

const REGION_FALLBACK_IMAGE: Record<RegionName, string> = {
  North: "/hanoi-city-vietnam.jpg",
  Central: "/hoi-an-ancient-town-lanterns.jpg",
  South: "/phu-quoc-island-beach.jpg",
}

const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

const RAW_PROVINCES: Array<{ provinceId: number; name: string; regionId: 1 | 2 | 3 }> = [
  { provinceId: 1, name: "Hà Nội", regionId: 1 },
  { provinceId: 2, name: "Vĩnh Phúc", regionId: 1 },
  { provinceId: 3, name: "Bắc Ninh", regionId: 1 },
  { provinceId: 4, name: "Quảng Ninh", regionId: 1 },
  { provinceId: 5, name: "Hải Dương", regionId: 1 },
  { provinceId: 6, name: "Hải Phòng", regionId: 1 },
  { provinceId: 7, name: "Hưng Yên", regionId: 1 },
  { provinceId: 8, name: "Thái Bình", regionId: 1 },
  { provinceId: 9, name: "Hà Nam", regionId: 1 },
  { provinceId: 10, name: "Nam Định", regionId: 1 },
  { provinceId: 11, name: "Ninh Bình", regionId: 1 },
  { provinceId: 12, name: "Hà Giang", regionId: 1 },
  { provinceId: 13, name: "Cao Bằng", regionId: 1 },
  { provinceId: 14, name: "Bắc Kạn", regionId: 1 },
  { provinceId: 15, name: "Tuyên Quang", regionId: 1 },
  { provinceId: 16, name: "Lào Cai", regionId: 1 },
  { provinceId: 17, name: "Yên Bái", regionId: 1 },
  { provinceId: 18, name: "Thái Nguyên", regionId: 1 },
  { provinceId: 19, name: "Lạng Sơn", regionId: 1 },
  { provinceId: 20, name: "Bắc Giang", regionId: 1 },
  { provinceId: 21, name: "Phú Thọ", regionId: 1 },
  { provinceId: 22, name: "Điện Biên", regionId: 1 },
  { provinceId: 23, name: "Lai Châu", regionId: 1 },
  { provinceId: 24, name: "Sơn La", regionId: 1 },
  { provinceId: 25, name: "Hòa Bình", regionId: 1 },
  { provinceId: 26, name: "Thanh Hóa", regionId: 2 },
  { provinceId: 27, name: "Nghệ An", regionId: 2 },
  { provinceId: 28, name: "Hà Tĩnh", regionId: 2 },
  { provinceId: 29, name: "Quảng Bình", regionId: 2 },
  { provinceId: 30, name: "Quảng Trị", regionId: 2 },
  { provinceId: 31, name: "Thừa Thiên Huế", regionId: 2 },
  { provinceId: 32, name: "Đà Nẵng", regionId: 2 },
  { provinceId: 33, name: "Quảng Nam", regionId: 2 },
  { provinceId: 34, name: "Quảng Ngãi", regionId: 2 },
  { provinceId: 35, name: "Bình Định", regionId: 2 },
  { provinceId: 36, name: "Phú Yên", regionId: 2 },
  { provinceId: 37, name: "Khánh Hòa", regionId: 2 },
  { provinceId: 38, name: "Ninh Thuận", regionId: 2 },
  { provinceId: 39, name: "Bình Thuận", regionId: 2 },
  { provinceId: 40, name: "Kon Tum", regionId: 2 },
  { provinceId: 41, name: "Gia Lai", regionId: 2 },
  { provinceId: 42, name: "Đắk Lắk", regionId: 2 },
  { provinceId: 43, name: "Đắk Nông", regionId: 2 },
  { provinceId: 44, name: "Lâm Đồng", regionId: 2 },
  { provinceId: 45, name: "Bình Phước", regionId: 3 },
  { provinceId: 46, name: "Tây Ninh", regionId: 3 },
  { provinceId: 47, name: "Bình Dương", regionId: 3 },
  { provinceId: 48, name: "Đồng Nai", regionId: 3 },
  { provinceId: 49, name: "Bà Rịa - Vũng Tàu", regionId: 3 },
  { provinceId: 50, name: "Hồ Chí Minh", regionId: 3 },
  { provinceId: 51, name: "Long An", regionId: 3 },
  { provinceId: 52, name: "Tiền Giang", regionId: 3 },
  { provinceId: 53, name: "Bến Tre", regionId: 3 },
  { provinceId: 54, name: "Trà Vinh", regionId: 3 },
  { provinceId: 55, name: "Vĩnh Long", regionId: 3 },
  { provinceId: 56, name: "Đồng Tháp", regionId: 3 },
  { provinceId: 57, name: "An Giang", regionId: 3 },
  { provinceId: 58, name: "Kiên Giang", regionId: 3 },
  { provinceId: 59, name: "Cần Thơ", regionId: 3 },
  { provinceId: 60, name: "Hậu Giang", regionId: 3 },
  { provinceId: 61, name: "Sóc Trăng", regionId: 3 },
  { provinceId: 62, name: "Bạc Liêu", regionId: 3 },
  { provinceId: 63, name: "Cà Mau", regionId: 3 },
]

export const VIETNAM_PROVINCES: VietnamProvince[] = RAW_PROVINCES.map((province) => {
  const region = REGION_MAP[province.regionId]
  const slug = SLUG_OVERRIDES[province.provinceId] ?? slugify(province.name)
  return {
    id: slug,
    name: province.name,
    provinceId: province.provinceId,
    region,
    imageUrl: CUSTOM_IMAGES[province.name] ?? REGION_FALLBACK_IMAGE[region],
  }
})

export const findProvince = (param: string) =>
  VIETNAM_PROVINCES.find(
    (province) => province.id === param || String(province.provinceId) === param,
  )

export const CATEGORIES = [
  { id: "destinations", name: "Destinations", icon: "🏔️" },
  { id: "festivals", name: "Festivals", icon: "🎉" },
  { id: "activities", name: "Activities", icon: "🎒" },
  { id: "hotels", name: "Hotels", icon: "🏨" },
  { id: "restaurants", name: "Restaurants", icon: "🍽️" },
]
