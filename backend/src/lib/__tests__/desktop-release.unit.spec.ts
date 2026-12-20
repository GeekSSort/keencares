import { parseFeed, releaseFrom } from "../desktop-release"

// the shapes electron-builder writes (desktop/dist/latest-mac.yml of a real build)
const MAC = `version: 1.0.0
files:
  - url: KeenCares-Mac.zip
    sha512: NhwXJ/eC8kD0+BIkZ8Jsfp==
    size: 131590880
  - url: KeenCares-Mac.dmg
    sha512: mS32e9FygqhXeyMAHDw86G==
    size: 135648021
path: KeenCares-Mac.zip
sha512: NhwXJ/eC8kD0+BIkZ8Jsfp==
releaseDate: '2026-12-20T19:00:46.190Z'
`
const WIN = `version: 1.0.1
files:
  - url: KeenCares-Setup.exe
    sha512: abc==
    size: 96000000
path: KeenCares-Setup.exe
sha512: abc==
releaseDate: '2026-12-22T08:00:00.000Z'
`

describe("parseFeed", () => {
  it("reads the version, the date and every file with its size", () => {
    expect(parseFeed(MAC)).toEqual({
      version: "1.0.0", releaseDate: "2026-12-20T19:00:46.190Z",
      files: [{ url: "KeenCares-Mac.zip", size: 131590880 }, { url: "KeenCares-Mac.dmg", size: 135648021 }],
    })
  })
  it("refuses what is not a feed", () => {
    expect(parseFeed("<html>Not found</html>")).toBeNull()
    expect(parseFeed(undefined)).toBeNull()
  })
})

describe("releaseFrom", () => {
  it("offers each installer from its own feed, at the downloads address, with the newer version", () => {
    const r = releaseFrom(parseFeed(WIN), parseFeed(MAC), "https://downloads.example/desktop")
    expect(r).toEqual({
      version: "1.0.1", published_at: "2026-12-22T08:00:00.000Z",
      windows: { url: "https://downloads.example/desktop/KeenCares-Setup.exe", size: 96000000 },
      mac: { url: "https://downloads.example/desktop/KeenCares-Mac.dmg", size: 135648021 },
    })
  })
  it("says nothing before the first release, and offers only the installer each feed names", () => {
    expect(releaseFrom(null, null)).toBeNull()
    const onlyMac = releaseFrom(null, parseFeed(MAC), "https://d.example")
    expect(onlyMac?.windows).toBeNull()
    expect(onlyMac?.mac?.url).toBe("https://d.example/KeenCares-Mac.dmg")
    expect(releaseFrom(parseFeed(WIN.replace("KeenCares-Setup.exe", "../evil.exe").replace("KeenCares-Setup.exe", "../evil.exe")), null)).toBeNull()
  })
})
