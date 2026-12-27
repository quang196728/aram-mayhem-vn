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
        catalog[key] = dict(name=vi, en=match.get("name", {}).get("en", vi),
                            rarity=rarity, tags=[TAGS[t] for t in info["augmentDisplayTags"]],
                            pick=match.get("pickRate"), change=match.get("pickRateChange"),
                            description=describe(definitions[key], mode, strings))
    return catalog, codes


def popular(data, count):
    return sorted(data, key=lambda x: x.get("games", x.get("pick", 0)), reverse=True)[:count]


def fingerprint(meta, index, version):
    return dict(release=index["releaseId"], sequence=meta["seq"], version=version,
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
                          summary=plain(info.get("plaintext", "")))
    hero_stats = read("heroes")
    selected = {v["championId"]: v for v in stats["rows"]}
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
        pairs = sorted(summoners[k].items(), key=lambda row: -row[1]["games"])[:3]
        skills = {}
        for letter, skill in zip("QWER", hero["spells"]):
            icon = skill["image"]
            skills[letter] = dict(name=skill["name"], description=plain(skill["description"]),
                                  file=icon["sprite"], x=icon["x"], y=icon["y"])
        suggested = [key for key, row in sorted(recommended[k].items(), key=lambda t: -t[1]["games"])
                     if not row['low_sample'] and equipment[key]["category"] == "complete_equipment"][:12]
        roster[k] = dict(
            name=hero["name"], code=code, title=hero["title"], roles=[ROLES[t] for t in hero["tags"]],
            win=round(rec["win_rate"] * 100, 3), rank=rec["rank"], games=rec["games"],
            pick=selected[code]["pickRate"], change=selected[code]["pickRateChange"],
            # Only counts are used for augment prevalence. No per-augment win rates.
            owned={aid: row["games"] for aid, row in holdings[k].items() if aid in catalog},
            destiny=[x["item"] for x in destiny.get(k, {}).get("3081", {}).get("items", [])],
            core=triples[k], allSample=k in fallback, situational=suggested,
            boots=popular(builds["shoes"], 3), start=popular(builds["start"], 3),
            skills=skills, orders=popular(card["skills"], 3),
            sums=[dict(ids=key.split("+"), games=value["games"]) for key, value in pairs])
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
    data['bands'] = {}
    for band in ('casual', 'mid', 'high'):
        prefix = 'bands/' + band + '/'
        hero_stats, holdings, summoners = [read(prefix + n) for n in ('heroes','hero_augments','hero_spells')]
        data['bands'][band] = {}
        for k in roster:
            rec = hero_stats[k]
            pairs = sorted(summoners[k].items(), key=lambda row: -row[1]["games"])[:3]
            data['bands'][band][k] = dict(
                win=round(rec['win_rate'] * 100, 3), rank=rec['rank'], games=rec['games'],
                owned={aid: row["games"] for aid, row in holdings[k].items() if aid in catalog},
                sums=[dict(ids=key.split("+"), games=value["games"]) for key, value in pairs])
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
    for band in data["bands"].values():
        for row in band.values():
            if not row["games"] or not row["sums"] or any(set(pair["ids"])-data["spells"].keys() for pair in row["sums"]):
                raise ValueError("Mẫu người chơi không đầy đủ")
    for key, hero in data["champions"].items():
        if not all([hero["roles"], hero["name"], hero["core"], hero["orders"], hero["owned"]]):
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
