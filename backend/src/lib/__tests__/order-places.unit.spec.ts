import { readFileSync } from "fs"
import { join } from "path"
import { DISTRICTS, THANAS, areaText, placeOf, thanaOf } from "../order-places"

const MAP = join(__dirname, "../../admin/routes/order-map")
const names = (file: string) => (JSON.parse(readFileSync(join(MAP, file), "utf8")).features as any[]).map((f) => f.properties.name).sort()

describe("the map files and the lists agree", () => {
  it("every district on the map is a district the report knows, and the other way round", () => {
    expect(names("districts.json")).toEqual([...DISTRICTS].sort())
  })
  it("every Dhaka thana on the map is a thana the report knows", () => {
    expect(names("dhaka-thanas.json")).toEqual([...THANAS].sort())
  })
})

describe("placeOf", () => {
  it("reads the checkout's names", () => {
    expect(placeOf("Dhaka City")).toEqual({ district: "Dhaka", inside_dhaka: true })
    expect(placeOf("Dhaka (outside the city)")).toEqual({ district: "Dhaka", inside_dhaka: false })
    expect(placeOf("Cox's Bazar").district).toBe("Cox's Bazar")
    expect(placeOf("Chapai Nawabganj").district).toBe("Chapai Nawabganj")
  })
  it("reads older spellings, and gives null for what is not a district", () => {
    expect(placeOf("Chittagong").district).toBe("Chattogram")
    expect(placeOf("comilla").district).toBe("Cumilla")
    expect(placeOf("Jessore").district).toBe("Jashore")
    expect(placeOf("").district).toBeNull()
    expect(placeOf("Mars").district).toBeNull()
  })
})

describe("thanaOf", () => {
  it("matches what customers type, in English and Bangla, with any spacing", () => {
    expect(thanaOf("Mirpur 10")).toBe("Mirpur")
    expect(thanaOf("mirpur-11")).toBe("Pallabi")
    expect(thanaOf("Mirpur11, Block C")).toBe("Pallabi")
    expect(thanaOf("মিরপুর ১")).toBe("Shah Ali")
    expect(thanaOf("Dhanmondi 27")).toBe("Dhanmondi")
    expect(thanaOf("উত্তরা")).toBe("Uttara")
    expect(thanaOf("Uttara sector 7")).toBe("Uttara")
  })
  it("the more specific name wins", () => {
    expect(thanaOf("Merul Badda")).toBe("Badda")
    expect(thanaOf("Mohakhali DOHS")).toBe("Cantonment")
    expect(thanaOf("Malibagh Chowdhurypara")).toBe("Khilgaon")
    expect(thanaOf("Malibagh")).toBe("Ramna")
  })
  it("falls back to the address line, and gives null when nothing known is mentioned", () => {
    expect(thanaOf("", "House 5, Road 3, Banani")).toBe("Gulshan")
    expect(thanaOf("near the big mosque")).toBeNull()
    expect(thanaOf(null, null)).toBeNull()
  })
  it("a word inside another word does not match", () => {
    expect(thanaOf("Wariya Tower")).toBeNull() // not Wari
    expect(areaText("Mirpur-10")).toBe(" mirpur 10 ")
  })
})
