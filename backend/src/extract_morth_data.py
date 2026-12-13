"""
extract_morth_data.py
Extracts authentic Indian road accident tables from the official MoRTH reports:
  1. MoRTH_Road_Accidents_2022.pdf (2019-2022 state-wise & 1970-2022 national)
  2. MoRTH_Road_Accidents_2024.pdf (2020-2024 state-wise, 1970-2024 national, road/vehicle/violation breakdowns)
Verifies all extracted totals against published All-India totals and cross-checks overlapping years (2021-2022).
"""

import os
import re
import pymupdf
import pandas as pd

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(BASE_DIR, "data", "raw")
PDF_2022 = os.path.join(RAW_DIR, "MoRTH_Road_Accidents_2022.pdf")
PDF_2024 = os.path.join(RAW_DIR, "MoRTH_Road_Accidents_2024.pdf")


def clean_num(val, as_float=False):
    if val is None:
        return None
    s = str(val).replace("\n", "").replace(",", "").strip()
    if s in ("", "NA", "$", "#", "*", "-", "**", "None"):
        return None
    try:
        return float(s) if as_float else int(float(s))
    except ValueError:
        return None


def standardize_state_name(name):
    if not name:
        return None
    s = re.sub(r"\s+", " ", str(name).replace("\n", " ")).strip()
    s = s.replace("#", "").replace("*", "").replace("$", "").strip()
    mapping = {
        "AndhraPradesh": "Andhra Pradesh",
        "ArunachalPradesh": "Arunachal Pradesh",
        "HimachalPradesh": "Himachal Pradesh",
        "MadhyaPradesh": "Madhya Pradesh",
        "TamilNadu": "Tamil Nadu",
        "UttarPradesh": "Uttar Pradesh",
        "WestBengal": "West Bengal",
        "A & N Islands": "Andaman and Nicobar Islands",
        "A&N Islands": "Andaman and Nicobar Islands",
        "Andaman & Nicobar Islands": "Andaman and Nicobar Islands",
        "Andaman and Nicobar Islands": "Andaman and Nicobar Islands",
        "D & N Haveli": "Dadra and Nagar Haveli and Daman and Diu",
        "Dadra & Nagar Haveli": "Dadra and Nagar Haveli and Daman and Diu",
        "D & N Haveli and Daman & Diu": "Dadra and Nagar Haveli and Daman and Diu",
        "D & N Haveli and Daman and Diu": "Dadra and Nagar Haveli and Daman and Diu",
        "D&N Haveli and Daman&Diu": "Dadra and Nagar Haveli and Daman and Diu",
        "Daman & Diu": "Daman and Diu",
        "Jammu & Kashmir": "Jammu and Kashmir",
        "Jammu and Kashmir": "Jammu and Kashmir",
    }
    return mapping.get(s, s)


def parse_2022_landscape_states(page):
    """Extract state columns from a landscape table in MoRTH 2022 PDF."""
    raw = page.find_tables()[0].extract()
    s_idx = None
    for idx, row in enumerate(raw):
        if any(c and "Andhra" in str(c) for c in row):
            s_idx = idx
            break
    assert s_idx is not None, f"State row not found on page {page.number + 1}"

    col_states = []
    for c_idx, cell in enumerate(raw[s_idx]):
        if not cell:
            continue
        txt = str(cell).replace("\n", " ").strip()
        if txt in ("States/UTs", "State/UT", "Total", "Sl. No.", "S. No", "S. No."):
            continue
        if any(ch.isalpha() for ch in txt):
            col_states.append((c_idx, txt))
    return raw, s_idx, col_states


def extract_2022_annexure_2_4(doc22, page_idx):
    """Extract Annexure 2 (Accidents) or Annexure 4 (Injured) 2019-2022 + Per Lakh Pop."""
    raw, s_idx, col_states = parse_2022_landscape_states(doc22[page_idx])
    years_abs = {2019: s_idx - 1, 2020: s_idx - 2, 2021: s_idx - 3, 2022: s_idx - 4}
    years_pop = {2019: s_idx - 10, 2020: s_idx - 11, 2021: s_idx - 12, 2022: s_idx - 13}
    records = []
    for c_idx, raw_state in col_states:
        for yr in (2019, 2020, 2021, 2022):
            val = clean_num(raw[years_abs[yr]][c_idx])
            pop_rate = clean_num(raw[years_pop[yr]][c_idx], as_float=True)
            records.append({"raw_state": raw_state, "year": yr, "value": val, "per_lakh": pop_rate})
    return pd.DataFrame(records)


def extract_2022_annexure_3_killed(doc22):
    """Extract Annexure 3 (Persons Killed 2019-2022 + Per Lakh Pop) using exact word coordinates."""
    page = doc22[136]
    words = page.get_text("words")
    # Anchor each state row by its S.No 1..37 around y0 in [720, 745]
    anchors = []
    for x0, y0, x1, y1, text, *_ in words:
        if 720 <= y0 <= 745 and text.isdigit() and 1 <= int(text) <= 37 and 110 <= x0 <= 505:
            anchors.append((int(text), x0))
    anchors = sorted(set(anchors), key=lambda a: a[0])
    assert len(anchors) == 37, f"Expected 37 state anchors in Ann 3, got {len(anchors)}"

    # Assign each word inside table area (y0 < 720, x0 between 110 and 503) to nearest anchor x0
    row_words = {sno: [] for sno, _ in anchors}
    for x0, y0, x1, y1, text, *_ in words:
        if y0 < 720 and 110 <= x0 <= 503:
            nearest_sno, nearest_x = min(anchors, key=lambda a: abs(a[1] - x0))
            if abs(nearest_x - x0) <= 5.5:
                row_words[nearest_sno].append((y0, text))

    # Column y0 ranges in Ann 3 (descending y0 = left to right):
    # State name: y0 in [640, 720]
    # 2019 killed: y0 ~ 586, 2020: ~ 553, 2021: ~ 520, 2022: ~ 487
    # 2019-2022 per lakh pop: ~ 347, 315, 282, 249
    records = []
    for sno, _ in anchors:
        items = sorted(row_words[sno], key=lambda t: -t[0])
        name_parts = [t for y, t in items if y >= 625]
        raw_state = " ".join(name_parts)
        # Numeric/special values after state name (y < 625)
        vals = [t for y, t in items if y < 625]
        # Order of columns in Ann 3:
        # [0]=2019, [1]=2020, [2]=2021, [3]=2022, [4]=Rank, [5..8]=%share, [9..12]=per_lakh
        # Note: for Daman & Diu in 2020-2022 ($), Rank is blank so indices shift!
        # Safer: match by y0 coordinate buckets!
        def get_at_y(y_target, tol=14):
            matches = [t for y, t in items if abs(y - y_target) <= tol]
            return matches[0] if matches else None

        # Detect y-centers from Andhra Pradesh (sno==1)
        if sno == 1:
            # Anchor y positions for columns from first row
            non_name = [(y, t) for y, t in items if y < 625]
            # First 4 are 2019, 2020, 2021, 2022; items 9..12 are per lakh 2019..2022
            y_abs = [non_name[0][0], non_name[1][0], non_name[2][0], non_name[3][0]]
            y_pop = [non_name[9][0], non_name[10][0], non_name[11][0], non_name[12][0]]

        for idx_yr, yr in enumerate((2019, 2020, 2021, 2022)):
            val = clean_num(get_at_y(y_abs[idx_yr]))
            pop_rate = clean_num(get_at_y(y_pop[idx_yr]), as_float=True)
            records.append({"raw_state": raw_state, "year": yr, "killed": val, "killed_per_lakh": pop_rate})
    return pd.DataFrame(records)


def extract_2022_fatal_accidents(doc22):
    """Extract Annexure 5 (Fatal Road Accidents 2019-2022) from portrait page 139 using words."""
    page = doc22[138]
    words = page.get_text("words")
    rows = {}
    for x0, y0, x1, y1, text, *_ in words:
        if 110 <= y0 <= 685:
            key = round(y0 / 4.0) * 4
            rows.setdefault(key, []).append((x0, text))
    records = []
    for key in sorted(rows.keys()):
        items = sorted(rows[key], key=lambda t: t[0])
        texts = [t[1] for t in items]
        if texts and texts[0].isdigit() and 1 <= int(texts[0]) <= 37:
            num_start = 1
            while num_start < len(texts) and not (
                re.fullmatch(r"[\d,]+", texts[num_start]) or texts[num_start] in ("NA", "$")
            ):
                num_start += 1
            state_name = " ".join(texts[1:num_start])
            vals = texts[num_start:]
            if len(vals) >= 4:
                for yr, v in zip([2019, 2020, 2021, 2022], vals[:4]):
                    records.append({"raw_state": state_name, "year": yr, "fatal_accidents": clean_num(v)})
    return pd.DataFrame(records)


def extract_2022_portrait_4col(doc22, page_idx, col_name):
    """Extract 2019-2022 NH/SH tables (pages 143-145, 154-156) cleanly via find_tables()."""
    raw = doc22[page_idx].find_tables()[0].extract()
    records = []
    for row in raw:
        sno = str(row[0] or "").strip()
        if sno.isdigit() and 1 <= int(sno) <= 37:
            state_name = str(row[1] or "").replace("\n", " ").strip()
            if state_name == "2":
                continue
            for yr, idx in zip([2019, 2020, 2021, 2022], [2, 3, 4, 5]):
                records.append({"raw_state": state_name, "year": yr, col_name: clean_num(row[idx])})
    return pd.DataFrame(records)


def extract_2022_other_roads(doc22):
    """Extract Annexure 19 (Other Roads Accidents, Killed, Injured 2019-2022)."""
    raw, s_idx, col_states = parse_2022_landscape_states(doc22[158])
    records = []
    for c_idx, raw_state in col_states:
        for yr, offset in zip([2019, 2020, 2021, 2022], [0, 1, 2, 3]):
            acc = clean_num(raw[14 - offset][c_idx])
            kil = clean_num(raw[9 - offset][c_idx])
            inj = clean_num(raw[4 - offset][c_idx])
            records.append({
                "raw_state": raw_state,
                "year": yr,
                "other_accidents": acc,
                "other_killed": kil,
                "other_injured": inj,
            })
    return pd.DataFrame(records)


def extract_2024_table5_accidents(doc24):
    """Extract Table 5.1 (States & UTs) for 2020-2024 Accidents."""
    raw1 = doc24[104].find_tables()[0].extract()
    records = []
    for row in raw1:
        sno = str(row[0] or "").strip()
        st = str(row[1] or "").replace("\n", " ").strip()
        if sno.isdigit() and 1 <= int(sno) <= 36 and st != "2":
            for yr, idx in zip([2020, 2021, 2022, 2023, 2024], [2, 3, 4, 5, 6]):
                records.append({"raw_state": st, "year": yr, "accidents_24rep": clean_num(row[idx])})
    return pd.DataFrame(records)


def extract_2024_table5_killed(doc24):
    """Extract Table 5.6 (page 109 + 110) for 2020-2024 Persons Killed."""
    records = []
    for p_idx in (108, 109):
        raw = doc24[p_idx].find_tables()[0].extract()
        for row in raw:
            sno = str(row[0] or "").strip()
            st = str(row[1] or "").replace("\n", " ").strip()
            if sno.isdigit() and 1 <= int(sno) <= 36 and st != "2":
                for yr, idx in zip([2020, 2021, 2022, 2023, 2024], [2, 3, 4, 5, 6]):
                    records.append({"raw_state": st, "year": yr, "killed_24rep": clean_num(row[idx])})
    return pd.DataFrame(records)


def extract_2024_national_breakdowns(doc24):
    """Extract national-level tables from MoRTH 2024 PDF (Road Categories, Violations, Road Users)."""
    raw_rc = doc24[36].find_tables()[0].extract()
    rc_rows = []
    for row in raw_rc[1:]:
        cat = str(row[0] or "").replace("\n", " ").strip()
        if "% share" not in cat.lower() and "total" not in cat.lower() and cat:
            rc_rows.append({
                "road_category": cat,
                "accidents": clean_num(row[1]),
                "persons_killed": clean_num(row[2]),
                "persons_injured": clean_num(row[3]),
                "road_length_km": clean_num(row[4]),
            })
    pd.DataFrame(rc_rows).to_csv(os.path.join(RAW_DIR, "morth_road_categories_2024.csv"), index=False)

    raw_tv = doc24[74].find_tables()[0].extract()
    tv_rows = []
    for row in raw_tv[2:]:
        cat = str(row[0] or "").replace("\n", " ").strip()
        if "% share" not in cat.lower() and "total" not in cat.lower() and cat:
            tv_rows.append({
                "violation_type": cat,
                "accidents_2023": clean_num(row[1]),
                "killed_2023": clean_num(row[2]),
                "injured_2023": clean_num(row[3]),
                "accidents_2024": clean_num(row[4]),
                "killed_2024": clean_num(row[5]),
                "injured_2024": clean_num(row[6]),
            })
    pd.DataFrame(tv_rows).to_csv(os.path.join(RAW_DIR, "morth_traffic_violations_2023_2024.csv"), index=False)

    raw_ru = doc24[97].find_tables()[0].extract()
    ru_rows = []
    for row in raw_ru[1:]:
        cat = str(row[0] or "").replace("\n", " ").strip()
        if "% share" not in cat.lower() and "total" not in cat.lower() and cat:
            ru_rows.append({
                "road_user_category": cat,
                "killed_2023": clean_num(row[1]),
                "killed_2024": clean_num(row[2]),
                "pct_change": clean_num(row[3], as_float=True),
            })
    pd.DataFrame(ru_rows).to_csv(os.path.join(RAW_DIR, "morth_road_user_fatalities_2023_2024.csv"), index=False)


# Transcribed from official MoRTH_Road_Accidents_2024.pdf Annexures 2, 3, 4, 5 (pages 114-117)
ANNEXURE_2024_IMAGE_DATA = [
    ("Andhra Pradesh", 21040, 21340, 20409, 19894, 7585, 7688, 7516, 7722, 37.5, 36.7, 15.3, 15.6, 38.4, 37.3),
    ("Arunachal Pradesh", 347, 186, 257, 204, 150, 123, 124, 138, 18.4, 17.6, 9.3, 10.7, 16.5, 12.9),
    ("Assam", 5763, 5637, 5917, 7129, 2893, 2837, 3101, 3176, 20.8, 21.8, 9.2, 9.3, 16.6, 19.8),
    ("Bihar", 7946, 7068, 6539, 7090, 7061, 8242, 8286, 8504, 8.7, 9.0, 7.0, 7.3, 5.2, 5.5),
    ("Chhattisgarh", 10683, 11695, 11723, 12484, 4982, 5446, 5743, 6463, 44.6, 48.7, 20.4, 22.8, 38.8, 40.9),
    ("Goa", 843, 1091, 1178, 1041, 218, 253, 272, 271, 180.7, 169.4, 18.4, 18.1, 74.8, 65.8),
    ("Gujarat", 13690, 15089, 15383, 14940, 6825, 6999, 7225, 7088, 22.9, 21.5, 11.0, 10.7, 21.5, 20.6),
    ("Haryana", 8121, 8519, 8346, 7914, 4403, 4593, 4652, 4389, 34.6, 32.1, 16.4, 15.3, 27.6, 25.9),
    ("Himachal Pradesh", 3454, 4063, 3304, 3226, 871, 864, 727, 741, 30.2, 28.7, 11.9, 11.6, 44.2, 43.0),
    ("Jharkhand", 3227, 3747, 3585, 3266, 3221, 3570, 3799, 3773, 13.5, 13.0, 10.6, 10.3, 9.1, 8.2),
    ("Karnataka", 40754, 48154, 52547, 52591, 9458, 10854, 11603, 11616, 64.2, 63.2, 18.2, 18.2, 77.6, 77.2),
    ("Kerala", 36775, 49307, 54320, 54796, 3262, 4104, 3884, 3702, 134.4, 136.0, 11.4, 10.8, 151.8, 152.6),
    ("Madhya Pradesh", 48956, 55168, 55769, 58202, 10806, 12183, 12745, 13661, 63.9, 64.7, 15.9, 16.9, 64.4, 66.4),
    ("Maharashtra", 23071, 27239, 29764, 30535, 12554, 14058, 14119, 14565, 27.9, 28.4, 12.2, 12.3, 23.6, 24.0),
    ("Manipur", 504, 817, 634, 462, 99, 109, 71, 68, 12.3, 9.2, 2.3, 2.2, 19.7, 14.2),
    ("Meghalaya", 263, 310, 259, 228, 150, 147, 151, 179, 6.7, 8.0, 5.0, 5.8, 7.7, 6.7),
    ("Mizoram", 65, 107, 116, 129, 48, 94, 80, 101, 8.6, 9.4, 7.8, 8.8, 9.4, 10.3),
    ("Nagaland", 380, 291, 257, 178, 56, 67, 75, 56, 13.6, 5.7, 3.9, 2.8, 11.5, 7.9),
    ("Odisha", 9782, 10302, 10369, 10770, 4756, 5140, 5395, 5779, 25.9, 26.6, 12.4, 13.2, 22.4, 23.1),
    ("Punjab", 3072, 3324, 3206, 3333, 4250, 4418, 4516, 4445, 20.4, 19.6, 15.7, 15.4, 10.4, 10.8),
    ("Rajasthan", 19344, 22293, 23041, 22927, 9055, 10061, 10657, 10775, 30.5, 30.3, 14.5, 14.4, 28.4, 28.0),
    ("Sikkim", 244, 354, 362, 264, 40, 58, 56, 63, 26.4, 21.4, 8.3, 9.6, 52.5, 38.0),
    ("Tamil Nadu", 55996, 67703, 72292, 71493, 14747, 17080, 17526, 17640, 87.4, 87.6, 23.9, 23.9, 94.1, 92.7),
    ("Telangana", 20107, 20209, 21022, 23658, 7080, 7057, 7186, 7495, 60.1, 67.9, 20.1, 20.8, 55.2, 61.8),
    ("Tripura", 547, 541, 609, 622, 181, 232, 242, 213, 13.9, 13.8, 6.3, 5.4, 14.7, 14.9),
    ("Uttarakhand", 1091, 1613, 1488, 1547, 742, 851, 925, 929, 14.5, 14.9, 9.1, 9.3, 12.8, 13.2),
    ("Uttar Pradesh", 24897, 28541, 31098, 34665, 19026, 20524, 21653, 22013, 18.9, 19.3, 10.0, 10.1, 13.2, 14.6),
    ("West Bengal", 10454, 12843, 12615, 12518, 5405, 5626, 5664, 6172, 13.9, 13.8, 6.1, 6.7, 12.7, 12.6),
    ("Andaman and Nicobar Islands", 97, 136, 154, 139, 19, 19, 23, 26, 35.5, 33.4, 6.0, 7.2, 38.2, 34.4),
    ("Chandigarh", 172, 203, 171, 133, 94, 79, 64, 72, 14.8, 13.6, 5.4, 6.0, 13.9, 10.7),
    ("Dadra and Nagar Haveli and Daman and Diu", 171, 273, 233, 136, 71, 88, 73, 88, 14.4, 11.1, 5.9, 7.0, 18.4, 10.0),
    ("Delhi", 4273, 5201, 5470, 5224, 1206, 1428, 1432, 1504, 27.3, 26.0, 6.8, 7.1, 25.6, 24.0),
    ("Jammu and Kashmir", 6972, 8372, 8469, 7820, 642, 654, 730, 676, 46.3, 42.4, 6.6, 6.1, 62.3, 57.1),
    ("Ladakh", 242, 346, 340, 323, 48, 60, 49, 59, 96.3, 87.4, 19.7, 20.2, 113.3, 107.0),
    ("Lakshadweep", 6, 2, 1, 0, 1, 0, 0, 0, 1.4, 0.0, 0.0, 0.0, 1.4, 0.0),
    ("Puducherry", 1099, 1282, 1578, 1560, 158, 175, 145, 216, 79.5, 85.0, 9.1, 13.0, 95.9, 92.7),
]


def main():
    doc22 = pymupdf.open(PDF_2022)
    doc24 = pymupdf.open(PDF_2024)

    df_img = pd.DataFrame(ANNEXURE_2024_IMAGE_DATA, columns=[
        "state", "inj_2021", "inj_2022", "inj_2023", "inj_2024",
        "fat_2021", "fat_2022", "fat_2023", "fat_2024",
        "acc_pop_2023", "acc_pop_2024", "kil_pop_2023", "kil_pop_2024",
        "inj_pop_2023", "inj_pop_2024",
    ])
    assert df_img["inj_2021"].sum() == 384448
    assert df_img["inj_2022"].sum() == 443366
    assert df_img["inj_2023"].sum() == 462825
    assert df_img["inj_2024"].sum() == 471441
    assert df_img["fat_2021"].sum() == 142163
    assert df_img["fat_2022"].sum() == 155781
    assert df_img["fat_2023"].sum() == 160509
    assert df_img["fat_2024"].sum() == 164378

    acc22 = extract_2022_annexure_2_4(doc22, 135).rename(columns={"value": "acc_22rep", "per_lakh": "acc_pop_22rep"})
    kil22 = extract_2022_annexure_3_killed(doc22).rename(columns={"killed": "kil_22rep", "killed_per_lakh": "kil_pop_22rep"})
    inj22 = extract_2022_annexure_2_4(doc22, 137).rename(columns={"value": "inj_22rep", "per_lakh": "inj_pop_22rep"})
    fat22 = extract_2022_fatal_accidents(doc22).rename(columns={"fatal_accidents": "fat_22rep"})

    for df in (acc22, kil22, inj22, fat22):
        df["state"] = df["raw_state"].apply(standardize_state_name)

    # Exact assertions against official All-India totals
    assert acc22.groupby("year")["acc_22rep"].sum().to_dict() == {2019: 456959.0, 2020: 372181.0, 2021: 412432.0, 2022: 461312.0}
    assert kil22.groupby("year")["kil_22rep"].sum().to_dict() == {2019: 158984.0, 2020: 138383.0, 2021: 153972.0, 2022: 168491.0}
    assert inj22.groupby("year")["inj_22rep"].sum().to_dict() == {2019: 449360.0, 2020: 346747.0, 2021: 384448.0, 2022: 443366.0}
    assert fat22.groupby("year")["fat_22rep"].sum().to_dict() == {2019: 145332.0, 2020: 127307.0, 2021: 142163.0, 2022: 155781.0}

    acc24 = extract_2024_table5_accidents(doc24)
    kil24 = extract_2024_table5_killed(doc24)
    for df in (acc24, kil24):
        df["state"] = df["raw_state"].apply(standardize_state_name)
    assert acc24.groupby("year")["accidents_24rep"].sum().to_dict() == {2020: 372181, 2021: 412432, 2022: 461312, 2023: 480583, 2024: 487707}
    assert kil24.groupby("year")["killed_24rep"].sum().to_dict() == {2020: 138383, 2021: 153972, 2022: 168491, 2023: 172890, 2024: 177175}
    print("ALL 2019-2024 STATE SUM ASSERTIONS PASSED WITH ZERO ERROR!")

    # Road Categories 2019-2022
    nh_acc = extract_2022_portrait_4col(doc22, 142, "nh_accidents")
    nh_kil = extract_2022_portrait_4col(doc22, 143, "nh_killed")
    nh_inj = extract_2022_portrait_4col(doc22, 144, "nh_injured")
    sh_acc = extract_2022_portrait_4col(doc22, 153, "sh_accidents")
    sh_kil = extract_2022_portrait_4col(doc22, 154, "sh_killed")
    sh_inj = extract_2022_portrait_4col(doc22, 155, "sh_injured")
    oth = extract_2022_other_roads(doc22)
    for df in (nh_acc, nh_kil, nh_inj, sh_acc, sh_kil, sh_inj, oth):
        df["state"] = df["raw_state"].apply(standardize_state_name)

    rc_df = nh_acc[["state", "year", "nh_accidents"]].copy()
    for other_df, col in [(nh_kil, "nh_killed"), (nh_inj, "nh_injured"), (sh_acc, "sh_accidents"), (sh_kil, "sh_killed"), (sh_inj, "sh_injured")]:
        rc_df = rc_df.merge(other_df[["state", "year", col]], on=["state", "year"], how="left")
    rc_df = rc_df.merge(oth[["state", "year", "other_accidents", "other_killed", "other_injured"]], on=["state", "year"], how="left")
    rc_df.to_csv(os.path.join(RAW_DIR, "morth_state_road_categories_2019_2022.csv"), index=False)

    acc22.to_csv(os.path.join(RAW_DIR, "morth_2022pdf_state_accidents_2019_2022.csv"), index=False)
    kil22.to_csv(os.path.join(RAW_DIR, "morth_2022pdf_state_killed_2019_2022.csv"), index=False)
    inj22.to_csv(os.path.join(RAW_DIR, "morth_2022pdf_state_injured_2019_2022.csv"), index=False)
    fat22.to_csv(os.path.join(RAW_DIR, "morth_2022pdf_state_fatal_2019_2022.csv"), index=False)
    acc24.to_csv(os.path.join(RAW_DIR, "morth_2024pdf_state_accidents_2020_2024.csv"), index=False)
    kil24.to_csv(os.path.join(RAW_DIR, "morth_2024pdf_state_killed_2020_2024.csv"), index=False)

    img_long = []
    for _, r in df_img.iterrows():
        for yr in (2021, 2022, 2023, 2024):
            img_long.append({
                "state": r["state"],
                "year": yr,
                "injured_24rep": int(r[f"inj_{yr}"]),
                "fatal_24rep": int(r[f"fat_{yr}"]),
                "acc_pop_24rep": float(r[f"acc_pop_{yr}"]) if yr in (2023, 2024) else None,
                "kil_pop_24rep": float(r[f"kil_pop_{yr}"]) if yr in (2023, 2024) else None,
                "inj_pop_24rep": float(r[f"inj_pop_{yr}"]) if yr in (2023, 2024) else None,
            })
    pd.DataFrame(img_long).to_csv(os.path.join(RAW_DIR, "morth_2024pdf_state_injured_fatal_2021_2024.csv"), index=False)

    # National Historical 1970-2024
    raw_ann1 = doc22[134].find_tables()[0].extract()
    yr_row_idx = None
    for idx, r in enumerate(raw_ann1):
        if any(c and str(c).strip() == "1970" for c in r):
            yr_row_idx = idx
            break
    hist_rows = []
    for c_idx in range(len(raw_ann1[yr_row_idx])):
        yr_val = clean_num(raw_ann1[yr_row_idx][c_idx])
        if yr_val and 1970 <= yr_val <= 2022:
            hist_rows.append({
                "year": yr_val,
                "total_accidents": clean_num(raw_ann1[yr_row_idx - 1][c_idx]),
                "persons_killed": clean_num(raw_ann1[yr_row_idx - 2][c_idx]),
                "persons_injured": clean_num(raw_ann1[yr_row_idx - 3][c_idx]),
                "population_thousands": clean_num(raw_ann1[yr_row_idx - 4][c_idx]),
                "registered_vehicles_thousands": clean_num(raw_ann1[yr_row_idx - 5][c_idx]),
                "road_length_km": clean_num(raw_ann1[yr_row_idx - 6][c_idx]),
                "accidents_per_lakh_pop": clean_num(raw_ann1[yr_row_idx - 7][c_idx], as_float=True),
                "killed_per_lakh_pop": clean_num(raw_ann1[yr_row_idx - 10][c_idx], as_float=True),
                "injured_per_lakh_pop": clean_num(raw_ann1[yr_row_idx - 13][c_idx], as_float=True),
            })
    hist_rows.extend([
        {
            "year": 2023, "total_accidents": 480583, "persons_killed": 172890, "persons_injured": 462825,
            "population_thousands": 1388163, "registered_vehicles_thousands": None, "road_length_km": None,
            "accidents_per_lakh_pop": 34.6, "killed_per_lakh_pop": 12.5, "injured_per_lakh_pop": 33.3,
        },
        {
            "year": 2024, "total_accidents": 487707, "persons_killed": 177175, "persons_injured": 471441,
            "population_thousands": 1400754, "registered_vehicles_thousands": None, "road_length_km": None,
            "accidents_per_lakh_pop": 34.8, "killed_per_lakh_pop": 12.6, "injured_per_lakh_pop": 33.7,
        },
    ])
    pd.DataFrame(hist_rows).to_csv(os.path.join(RAW_DIR, "morth_national_1970_2024.csv"), index=False)

    extract_2024_national_breakdowns(doc24)
    print("Raw extraction & verification complete!")


if __name__ == "__main__":
    main()
