"""Build the offline catalogue and publish only a validated, complete snapshot."""
import hashlib
import json
import re
import sys

from sources import APP, CACHE, download_art, download_data, read
from descriptions import describe, plain

ROLES = dict(Assassin="Sát thủ", Fighter="Đấu sĩ", Mage="Pháp sư",
             Marksman="Xạ thủ", Support="Hỗ trợ", Tank="Đỡ đòn")
TAGS = dict(kDamage="Sát thương", kUtility="Đa dụng", kSpeed="Tốc độ",
            kGeneral="Đa năng", kResilience="Chống chịu", kAlly="Đồng đội",
            kQuest="Nhiệm vụ", kQuestline="Chuỗi nhiệm vụ")


def augments():
    raw = read("augments")
    locale = {str(x['id']): x for x in read("cdaug")}
    mode = read("mode")
    definitions = {str(v['AugmentPlatformId']): v for v in mode.values()
                   if type(v) == dict and 'AugmentPlatformId' in v}
    strings = read("vi")["entries"]
    public_rows = read("latest/augments")["rows"]
    catalog, codes = {}, {}
    fixed = {'ARAM_BreadAndButter': 'Q', 'ARAM_BreadAndJam': 'W', 'ARAM_BreadAndCheese': 'E',
             **{'GoH_PentakillAug_' + letter: letter for letter in 'QWER'}}
    # King Me is available but not counted as held after it transforms.
    current_ids = set(raw) | ({'1337'} & definitions.keys())
    for key in sorted(current_ids, key=int):
        info = locale[key]
        vi = info["nameTRA"]
        matches = [row for row in public_rows if row["name"]["vi-VN"] == vi
                   or row["name"]["zh-CN"] == raw.get(key, {}).get("name")]
        if len(matches) > 1:
            raise ValueError(f"Tên lõi trùng nhau {key}")
        match = matches[0] if matches else {}
        if match:
            codes[match["augmentId"]] = key
        rarity = info["rarity"][1:].lower()
        if raw.get(key, {}).get("rarity", rarity) != rarity:
            raise ValueError(f"Cần kiểm tra độ hiếm {vi}.")
        ability = bool(definitions[key].get('IsAbilityAugment'))
        catalog[key] = dict(ability=ability, slot=fixed.get(info["augmentNameId"], "") if ability else "",
                            name=vi, zh=raw.get(key, {}).get("name", ""), en=match.get("name", {}).get("en", vi),
                            rarity=rarity, tags=[TAGS[t] for t in info["augmentDisplayTags"]],
                            pick=match.get("pickRate"), change=match.get("pickRateChange"),
                            description=describe(definitions[key], mode, strings))
    return catalog, codes


def popular(data, count):
    return sorted(data, key=lambda x: x.get("games", x.get("pick", 0)), reverse=True)[:count]


def by_win(rows):
    minimum = 0.1 * max((r["pick"] for r in rows), default=0)
    return sorted((r for r in rows if r["pick"] >= minimum and r["win"] is not None),
                  key=lambda r: -r["win"])[:3]


def result(row):
    games, wins, rate = row["games"], row["wins"], row["win_rate"]
    if not (0 <= wins <= games and games > 0 and abs(wins / games - rate) < 1e-6):
        raise ValueError("Số trận thắng không khớp với tỉ lệ.")
    return dict(games=games, wins=wins, win=rate)


def sample(rec, holdings, summoners, catalog):
    checked = result(rec)
    total = sum(row["games"] for row in summoners.values())
    pairs = [dict(ids=key.split("+"), pick=row["games"] / total, **result(row))
             for key, row in summoners.items()]
    enough = [row for row in pairs if row["games"] >= 1000 and row["pick"] >= .03]
    return dict(win=round(100 * checked["win"], 4), rank=rec["rank"], games=rec["games"],
                wins=rec["wins"], pick=round(100 * rec["pick_rate"], 4),
                augStats={key: result(row) for key, row in holdings.items() if key in catalog},
                sums=sorted(enough, key=lambda row: -row["win"])[:3] or popular(pairs, 1))


def band_shrink(overall, band):
    """AramHex public._band_shrink (MIT). Estimate cross-group variation net of sampling noise."""
    squared = noise = 0.0
    n = 0
    for key, hero in band.items():
        base = overall[key]
        for aid, row in hero["augStats"].items():
            other = base["augStats"].get(aid)
            if not other or row["games"] < 1000:
                continue
            p = row["win"]
            diff = (p - hero["win"] / 100) - (other["win"] - base["win"] / 100)
            squared += diff ** 2
            noise += p * (1 - p) * max(1 / row["games"] - 1 / other["games"], 1 / other["games"])
            n += 1
    if n < 200:
        return 3000
    variance = squared / n - noise / n
    return 30000 if variance <= 0 else int(min(30000, max(1000, .25 / variance)))


def fingerprint(meta, index, version):
    return dict(schema=5, release=index["releaseId"], sequence=meta["seq"], version=version,
                stats=hashlib.sha256(json.dumps(meta, sort_keys=True).encode()).hexdigest(),
                recommends=hashlib.sha256((CACHE / "hero_bundled.json").read_bytes()).hexdigest())


def build():
    meta = read("hex")
    stats = read("latest/champions")
    heroes = read("championFull")
    version = heroes["version"]
    aram_patch = stats["meta"]["patch"]
    major, minor = map(int, meta["patch"].split("."))
    if aram_patch != f"{major+10}.{minor}":
        raise ValueError(f"Hai nguồn chưa cùng bản cập nhật ({aram_patch}, {meta['patch']}).")
    catalog, codes = augments()
    spells = {s["key"]: dict(name=s["name"], description=plain(s["description"]))
              for s in read("summoner")["data"].values() if int(s["key"]) < 40}
    items = {}
    item_data = read("item")["data"]
    equipment = read("item_metadata")
    for key, record in equipment.items():
        info = item_data[key]
        match = re.search(r"<stats>(.*?)</stats>", info["description"], re.S)
        attrs = [plain(x) for x in match[1].split("<br>")] if match else []
        items[key] = dict(name=info["name"], cost=record["total"], stats=[v for v in attrs if v],
                          parts=[str(k) for k in info.get("from", []) if str(k) in equipment],
                          summary=plain(info.get("plaintext", "")))
    hero_stats = read("heroes")
    hexdata = read("hero_bundled")
    bundled = hexdata["heroes"]
    fallback = hexdata["components"]["core_release"]["all_fallback_heroes"]
    triples = read("core_builds")
    summoners = read("hero_spells")
    holdings = read("hero_augments")
    recommended = read("hero_item_recommendations")
    destiny = read("hero_augment_items")
    roster = {}
    for code, hero in heroes["data"].items():
        k = hero["key"]
        rec = hero_stats[k]
        card = bundled[k]
        builds = card["builds"]
        first_items = destiny.get(k, {}).get("3081", {}).get("items", [])
        skills = {}
        for letter, skill in zip("QWER", hero["spells"]):
            icon = skill["image"]
            skills[letter] = dict(name=skill["name"], description=plain(skill["description"]),
                                  file=icon["sprite"], x=icon["x"], y=icon["y"])
        suggested = [key for key, row in sorted(recommended[k].items(), key=lambda t: -t[1]["games"])
                     if not row['low_sample'] and equipment[key]["category"] == "complete_equipment"][:12]
        roster[k] = dict(
            name=hero["name"], code=code, title=hero["title"], roles=[ROLES[t] for t in hero["tags"]],
            **sample(rec, holdings[k], summoners[k], catalog),
            destiny=[x["item"] for x in first_items],
            firstStats={x["item"]: dict(games=x["games"], wins=x["wins"],
                                          win=x["wins"] / x["games"]) for x in first_items},
            itemStats={key: result(row) for key, row in recommended[k].items() if key in items},
            core=triples[k], allSample=k in fallback, situational=suggested,
            boots=by_win(builds["shoes"]), start=by_win(builds["start"]),
            skills=skills, orders=popular(card["skills"], 3))
    combos = []
    for entry in read("latest/combos")["rows"]:
        if not all(key in codes for key in entry["augmentIds"]):
            continue
        if not re.fullmatch(r"https://arammayhem\.com/combo/[\w.!'-]+/", entry["url"]):
            raise ValueError(entry["url"])
        combos.append(dict(hero=heroes["data"][entry["championId"]]["key"],
                           ids=[codes[code] for code in entry["augmentIds"]],
                           tags=entry["types"], url=entry["url"]))
    data = dict(sources=fingerprint(meta, read("index"), version), patch=aram_patch, version=version, matches=meta["matches"],
                sample=meta["snapshot_at"][:10], updated=stats["meta"]["statsDate"],
                champions=roster, augments=catalog, items=items, combos=combos, spells=spells)
    data['bands'], data['bandK'] = {}, {}
    for band in ('casual', 'mid', 'high'):
        prefix = 'bands/' + band + '/'
        hero_stats, holdings, summoners = [read(prefix + n) for n in ('heroes','hero_augments','hero_spells')]
        group = {key: sample(hero_stats[key], holdings[key], summoners[key], catalog)
                 for key in roster}
        data['bands'][band] = group
        data['bandK'][band] = band_shrink(roster, group)
    check(data)
    out = APP / "data.js"
    tmp = out.with_suffix(".tmp")
    tmp.write_text("globalThis.ARAM = " + json.dumps(data, ensure_ascii=False, separators=(',', ':'))
                   + ";\n", encoding="utf-8")
    tmp.replace(out)
    print(f"Bản {aram_patch}: {len(roster)} tướng, {len(catalog)} lõi, {len(combos)} combo.")


def check(data):
    art = APP / "art" / data["version"]
    for group, keys, ext in [("portraits", "champions", ".png"), ("splash", "champions", ".jpg"),
                             ("augments", "augments", ".png"), ("items", "items", ".png"),
                             ("spells", "spells", ".png")]:
        for key in data[keys]:
            if not (art / group / (key + ext)).is_file():
                raise FileNotFoundError(group + "/" + key)
    if len(data["champions"]) < 160 or len(data["augments"]) < 150 or len(data["combos"]) < 10:
        raise ValueError("Tập dữ liệu không đầy đủ.")
    for group in ('champions', 'items', 'augments', 'spells'):
        if not all(re.fullmatch(r"[0-9]+", x) for x in data[group]):
            raise ValueError("Mã dữ liệu không hợp lệ.")
    for band in [data["champions"], *data["bands"].values()]:
        for row in band.values():
            if not row["augStats"] or any(x["games"] > row["games"] for x in row["augStats"].values()):
                raise ValueError("Mẫu lõi không hợp lệ")
            if not row["games"] or not row["sums"] or any(set(pair["ids"])-data["spells"].keys() for pair in row["sums"]):
                raise ValueError("Mẫu người chơi không đầy đủ")
    for key, hero in data["champions"].items():
        if not all([hero["roles"], hero["name"], hero["core"], hero["orders"], hero["boots"], hero["augStats"]]):
            raise ValueError(f"Thiếu dữ liệu tướng {key}")
        if set(hero["destiny"] + hero["situational"] + [x["item"] for x in hero["boots"]]) - data["items"].keys():
            raise ValueError("Mã trang bị chưa có trong dữ liệu")
        for row in hero["core"] + hero["start"]:
            for item in row["items"]:
                if item not in data["items"]:
                    raise KeyError(item)
        for row in hero["sums"]:
            if set(row["ids"]) - data["spells"].keys():
                raise KeyError(row["ids"])
        if any(set(order["max"]) - set("QWER") for order in hero["orders"]):
            raise ValueError("Mã kỹ năng không hợp lệ")
        for spell in hero["skills"].values():
            if not re.fullmatch(r"spell[0-9]+\.png",spell["file"]) or not (art / "spells" / spell["file"]).is_file():
                raise FileNotFoundError(spell["file"])


if __name__ == "__main__":
    download_data("--refresh" in sys.argv)
    download_art()
    build()
