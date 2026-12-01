# Video (Google Flow, nền trắng, mèo đen nhìn ngang) → khung hình vector cho mascot.js (định dạng mascot-seq-*.json)
# mỗi khung: [w, h, eye|null, [[loại, x0, y0, dx, dy, ...], ...]]  loại 0 = thân đen, 1 = lỗ (mắt, khe giữa chân), 2 = vòng cổ vàng
import cv2, numpy as np, json, sys, os
SRC = sys.argv[1]; OUT = sys.argv[2]; os.makedirs(OUT, exist_ok=True)
CLIPS = ["walk", "run", "sit_idle", "sit_to_stand", "stand_to_sit", "turn",
         "groom_paw", "groom_body", "stretch", "sit_to_loaf", "loaf_to_curl", "sleep", "wake",      # nhóm 2 (liếm, vươn vai, nằm, cuộn, ngủ, dậy)
         "roll", "stalk", "meow", "annoyed", "pounce",      # nhóm 3 (lăn ngửa, rình, kêu, cáu vẫy đuôi, vồ)
         "look_up", "lick_lips", "loaf", "startle", "swat", "jump", "yarn", "scratch", "slip",      # nhóm 4 (30/11): thay các dáng còn dựng từ hình
         "stairs_up", "stairs_down", "fireplace", "basket_in", "basket_out",      # cầu thang · ngủ bên lò sưởi · rổ tre
         "brace_sit", "brace_stand"]      # nhóm 5 (1/12): giữ thăng bằng khi anh cuộn trang (khung gốc cắt sẵn: ngồi 40–236, đứng 36–236)
ONLY = [c for c in os.environ.get("ONLY", "").split(",") if c] or CLIPS      # chỉ ghi lại các clip này (cỡ vẫn tính theo cả bộ)
LOOPS = ("walk", "run", "sit_idle", "sleep", "stalk")
KEEP_TAIL = ("sit_to_loaf", "loaf_to_curl", "loaf", "fireplace", "basket_in")      # giữ đoạn cuối nằm yên thở → làm dáng nằm / cuộn tròn (phát tới lui)
SUB = int(os.environ.get("SUB", "2"))      # số khung giữa mỗi khoảng: 2 → 72 hình/giây
EDGE = ("fireplace", "basket_in")
# 🚶 clip mèo đi xa trong khung (cầu thang, rổ, lò sưởi, trượt té): mốc = tâm thân làm mượt + ghi đường đi (rx, đơn vị) → trình duyệt dời khung mèo theo,
#    hình mỗi khung chỉ còn dáng (không vượt khung vẽ ±310 đơn vị)
ROOT = ("stairs_up", "stairs_down", "fireplace", "basket_in", "basket_out", "slip")
# 🪜 cầu thang trong video (điểm ảnh, đo tay từ khung trống): mép trước mỗi bậc [x trái, x phải, y mặt bậc] – mặt bậc chân đứng = y mép trước − chênh phối cảnh
STAIR = {"stairs_up": {"steps": [[350, 510, 605], [510, 670, 520], [670, 830, 440], [830, 990, 355], [990, 1280, 275]], "edge": 683},
         "stairs_down": {"steps": [[0, 420, 355], [420, 585, 470], [570, 750, 580]], "edge": 683}}
def props_of(clip, n):      # đạo cụ màu kem (len, trụ cào, rổ) – kênh b* (vàng) cao hơn nền trắng xám; mèo đen trung tính nên không lẫn
    out = []
    for f in sorted(os.listdir(f"{SRC}/{clip}"))[:n]:
        im = cv2.imread(f"{SRC}/{clip}/{f}"); lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.int16)
        m = (((lab[..., 2] - 128) > 4) & (lab[..., 0] > 120)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        nn, _, st, cen = cv2.connectedComponentsWithStats(m); big = [i for i in range(1, nn) if st[i, 4] > 1500]
        if not big: out.append(None); continue
        x0 = min(st[i, 0] for i in big); y0 = min(st[i, 1] for i in big); x1 = max(st[i, 0] + st[i, 2] for i in big); y1 = max(st[i, 1] + st[i, 3] for i in big)
        out.append((x0, y0, x1, y1, sum(st[i, 4] for i in big)))
    return out      # mèo đi vào từ mép khung → bỏ các khung đầu còn bị mép cắt
SIT_H = 231.0          # chiều cao dáng ngồi trong hệ đơn vị hiện tại của mèo

def load(clip):
    fs = sorted(os.listdir(f"{SRC}/{clip}"))
    return [cv2.imread(f"{SRC}/{clip}/{f}") for f in fs]

def soft(im):       # 1 = lông đen, 0 = nền trắng (mềm ở mép)
    L = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.2)
    return np.clip((175 - L) / 90.0, 0, 1)

def goldmask(im):
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    g = ((hsv[..., 0] >= 5) & (hsv[..., 0] <= 38) & (hsv[..., 1] > 75) & (hsv[..., 2] > 105)).astype(np.uint8)
    return cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))

def biggest(m):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    if n <= 1: return m.astype(np.uint8)
    big = st[1:, 4].max(); keep = [i for i in range(1, n) if st[i, 4] >= max(400, big * 0.02)]
    return np.isin(lab, keep).astype(np.uint8)

def fill_small(m, amax):
    inv = (1 - m).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(inv, 4)
    out = m.copy()
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < amax and x > 0 and y > 0 and x + w < m.shape[1] and y + h < m.shape[0]: out[lab == i] = 1
    return out

def frames_masks(clip):
    ims = load(clip); S = [soft(im) for im in ims]; G0 = [goldmask(im) for im in ims]; del ims
    n = len(S); M = []
    # làm mềm theo thời gian: clip đứng yên 5 khung (1-4-6-4-1) → mép lông, khe chân, vòng cổ không lóe lên / tắt đi từng khung; đi / chạy giữ 3 khung (chân nhanh)
    W5 = [1, 4, 6, 4, 1] if clip not in ("walk", "run", "stalk", "pounce") else [0, 1, 3, 1, 0]
    def tav(L, i): ws = [(w, L[min(n - 1, max(0, i + d))]) for d, w in zip(range(-2, 3), W5) if w]; return sum(w * x.astype(np.float32) for w, x in ws) / sum(w for w, _ in ws)
    G = [((tav(G0, i) >= 0.5).astype(np.uint8)) for i in range(n)]      # vòng cổ: đa số phiếu trong 5 khung
    for i in range(n):
        s = tav(S, i)
        m = ((s > 0.5) | (G[i] > 0) | (G0[i] > 0)).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        m = biggest(m); m = fill_small(m, 900)
        M.append(m)
    return None, M, G

def torso(m, H):        # tâm thân (bỏ chân, đuôi, tai) – mốc đặt mèo ổn định
    k = max(9, int(H * 0.16) | 1); e = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    ys, xs = np.nonzero(e if e.sum() > 500 else m); return xs.mean(), ys.mean()

def eyes_of(m, g, ys0):
    ys, xs = np.nonzero(m); top = ys.min(); bot = ys.max(); H = bot - top
    band = (ys < top + 0.45 * H)
    cx = xs.mean(); tx = xs[ys == top].mean(); right = tx >= cx          # tai ở phía nào thân → hướng mặt
    hx = xs[band].max() if right else xs[band].min()                      # điểm đầu mũi
    hy = ys[band][np.argmax(xs[band]) if right else np.argmin(xs[band])]
    n, lab, st, cen = cv2.connectedComponentsWithStats(g, 8); E = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < 25 or a > 700 or max(w, h) > 2.6 * min(w, h): continue
        d = np.hypot(cen[i][0] - hx, cen[i][1] - hy)
        if d < 0.24 * H and cen[i][1] < top + 0.5 * H: E.append((d, i))
    E.sort(); E = E[:2]
    if len(E) == 2:      # mắt thứ 2 phải nằm ngang hàng, sát mắt chính – trước: mảnh vòng cổ gần đầu bị nhận là mắt → khoét lỗ trắng trên cổ
        (_, i0), (_, i1) = E
        if abs(cen[i1][1] - cen[i0][1]) > 0.06 * H or abs(cen[i1][0] - cen[i0][0]) > 0.16 * H: E = E[:1]
    eyes = [(cen[i][0], cen[i][1], st[i][2], st[i][3]) for _, i in E]      # (tâm x, tâm y, rộng, cao) – mắt chính trước
    return eyes, right

def eye_blobs(m, g):      # mọi đốm vàng nhỏ, tròn gần đầu = MẮT (không phải vòng cổ) → bỏ khỏi lớp vàng; mắt sẽ được vẽ lại đều đặn ở trình duyệt
    ys, xs = np.nonzero(m); top = ys.min(); H = ys.max() - top
    band = (ys < top + 0.45 * H); cx = xs.mean(); right = xs[ys == top].mean() >= cx
    hx = xs[band].max() if right else xs[band].min(); hy = ys[band][np.argmax(xs[band]) if right else np.argmin(xs[band])]
    n, lab, st, cen = cv2.connectedComponentsWithStats(g, 8); out = np.zeros_like(g)
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a > 900 or max(w, h) > 3.2 * max(1, min(w, h)): continue
        if np.hypot(cen[i][0] - hx, cen[i][1] - hy) < 0.3 * H and cen[i][1] < top + 0.55 * H: out[lab == i] = 1
    return out

def smoothc(c, sig):      # làm mịn viền dọc theo mép (Gauss vòng kín) → bỏ lông tơ lởm chởm đổi từng khung (mép "sôi"), giữ dáng
    p = c[:, 0, :].astype(np.float32); n = len(p); k = int(sig * 3)
    if n < 4 * k + 4: return c.astype(np.float32)
    w = np.exp(-0.5 * (np.arange(-k, k + 1) / sig) ** 2); w /= w.sum()
    P = np.concatenate([p[-k:], p, p[:k]])
    q = np.stack([np.convolve(P[:, 0], w, "valid"), np.convolve(P[:, 1], w, "valid")], 1)
    return q.reshape(-1, 1, 2).astype(np.float32)

def polys_of(m, em, gm, T):     # T(x, y) → đơn vị
    body = (m & (1 - em)).astype(np.uint8)
    cs, hi = cv2.findContours(body, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    P = []
    if hi is None: return P
    for c, h in zip(cs, hi[0]):
        if cv2.contourArea(c) < (140 if h[3] >= 0 else 300): continue      # lỗ nhỏ (khe chân thoáng qua) bỏ → không lóe từng khung
        a = cv2.approxPolyDP(smoothc(c, 1.3 if h[3] >= 0 else 2.2), 0.8, True)[:, 0, :].astype(np.float32)
        P.append((1 if h[3] >= 0 else 0, a))
    gold = cv2.morphologyEx((gm & m & (1 - em)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    cs, _ = cv2.findContours(gold, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for c in cs:
        if cv2.contourArea(c) < 70: continue
        P.append((2, cv2.approxPolyDP(smoothc(c, 1.6), 0.8, True)[:, 0, :].astype(np.float32)))
    out = []
    for t, a in P:
        U = np.array([T(x, y) for x, y in a]); r = np.round(U).astype(int)
        keep = [0] + [i for i in range(1, len(r)) if (r[i] != r[i - 1]).any()]; r = r[keep]
        if len(r) < 3: continue
        ar = 0.5 * np.sum(r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1])
        if (t == 1 and ar < 0) or (t != 1 and ar > 0): r = r[::-1]          # thân & vàng 1 chiều, lỗ chiều ngược lại (tô "nonzero" khoét lỗ đúng)
        d = [t, int(r[0, 0]), int(r[0, 1])]
        for i in range(1, len(r)): d += [int(r[i, 0] - r[i - 1, 0]), int(r[i, 1] - r[i - 1, 1])]
        out.append(d)
    return out

def heights(M):
    H = []
    for m in M: ys, xs = np.nonzero(m); H.append(ys.max() - ys.min())
    return np.array(H, float)

def ground_of(M):
    return float(np.percentile([np.nonzero(m)[0].max() for m in M], 90))

def smooth(a, w):
    if w <= 1: return np.array(a, float)
    p = w // 2; b = np.pad(np.array(a, float), p, mode="edge"); k = np.ones(w) / w
    return np.convolve(b, k, mode="valid")

def activity(M):
    d = [0] + [float(np.logical_xor(M[i], M[i - 1]).sum()) for i in range(1, len(M))]
    return np.array(d)

import pickle
SHP = (720, 1280)
def pk(L): return [np.packbits(m.astype(bool)) for m in L]
def up(L): return [np.unpackbits(p)[:SHP[0] * SHP[1]].reshape(SHP).astype(np.uint8) for p in L]
def cached(c):
    fn = f"{OUT}/cache3_{c}.pkl"
    if not os.path.exists(fn):
        _, M, G = frames_masks(c); pickle.dump((pk(M), pk(G)), open(fn, "wb")); del M, G
    return fn
FN = {c: cached(c) for c in CLIPS}      # (cache3: mặt nạ làm mềm 5 khung)
def get(c): M, G = pickle.load(open(FN[c], "rb")); return None, up(M), up(G)
def tarea(M):      # diện tích thân (bỏ chân, đuôi bằng phép mở với nhân cỡ ~16% chiều cao) – đo cỡ mèo ổn định hơn chiều cao (đi thì cúi đầu, hạ đuôi)
    out = []
    for m in M:
        ys = np.nonzero(m)[0]; H = ys.max() - ys.min(); kk = max(9, int(H * 0.16) | 1)
        out.append(float(cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kk, kk))).sum()))
    return np.array(out)
Hh, TA = {}, {}
_KC = f"{OUT}/scale_cache.pkl"; _kc = pickle.load(open(_KC, "rb")) if os.path.exists(_KC) else {}      # đo cỡ mỗi clip 1 lần (chậm) rồi lưu
for c in CLIPS:
    if c in _kc: Hh[c], TA[c] = _kc[c]; continue
    _, M_, _ = get(c); Hh[c] = heights(M_); TA[c] = tarea(M_); del M_; _kc[c] = (Hh[c], TA[c])
pickle.dump(_kc, open(_KC, "wb"))
hs_idle = np.median(Hh["sit_idle"])
a, b = Hh["sit_to_stand"], Hh["stand_to_sit"]; ta, tb = TA["sit_to_stand"], TA["stand_to_sit"]
ka, kb = SIT_H / np.median(a[:12]), SIT_H / np.median(b[-12:])        # 2 clip chuyển dáng: cỡ theo phần NGỒI (so với ngồi yên)
AU = (np.median(ta[-12:]) * ka ** 2 + np.median(tb[:12]) * kb ** 2) / 2      # diện tích thân lúc ĐỨNG (đơn vị²)
ks = lambda A: float(np.sqrt(AU / A))
ust = AU
K = {"sit_idle": SIT_H / hs_idle, "sit_to_stand": (ka + ks(np.median(ta[-12:]))) / 2, "stand_to_sit": (kb + ks(np.median(tb[:12]))) / 2,
     "walk": ks(np.median(TA["walk"])), "run": ks(np.median(TA["run"])), "turn": ks(np.median(TA["turn"][:12]))}
# nhóm 2: liếm (bắt đầu NGỒI → cỡ theo chiều cao ngồi), vươn vai / nằm / cuộn (bắt đầu ĐỨNG → diện tích thân), dậy (kết thúc đứng),
# ngủ (không có khung đứng → so diện tích với khung đầu của clip dậy, cùng dáng ngủ)
for c in ("groom_paw", "groom_body"): K[c] = SIT_H / np.median(Hh[c][:12])
for c in ("stretch", "sit_to_loaf", "loaf_to_curl"): K[c] = ks(np.median(TA[c][:12]))
K["roll"] = SIT_H / np.median(Hh["roll"][:12]); K["stalk"] = ks(np.median(TA["stalk"]))
for c in ("meow", "annoyed", "pounce"): K[c] = ks(np.median(TA[c][:12]))
K["wake"] = ks(np.median(TA["wake"][-12:])); K["sleep"] = K["wake"] * float(np.sqrt(np.median(TA["wake"][:12]) / np.median(TA["sleep"])))
# nhóm 4: bắt đầu NGỒI → theo chiều cao ngồi; bắt đầu ĐỨNG / đi → diện tích thân; vả (khom) → so với dáng khom chờ vồ của clip vồ (khung gốc 60–69)
for c in ("look_up", "lick_lips", "loaf", "startle", "jump", "yarn", "scratch"): K[c] = SIT_H / np.median(Hh[c][:12])
for c in ("stairs_up", "stairs_down", "slip"): K[c] = ks(np.median(TA[c][:12]))
K["fireplace"] = ks(np.median(TA["fireplace"][26:60])); K["basket_in"] = ks(np.median(TA["basket_in"][46:70]))
K["basket_out"] = SIT_H / np.median(Hh["basket_out"][-12:])
K["swat"] = K["pounce"] * float(np.sqrt(np.median(TA["pounce"][60:70]) / np.median(TA["swat"][:12])))
# 🔧 chỉnh cỡ sau khi so hình (1/12/2026): 3 clip ngồi đo theo chiều cao bị to hơn mèo trong clip liếm / đứng↔ngồi (ngồi thả lỏng, đầu thấp) → mèo "phóng to" lúc chuyển clip
#    tỉ lệ = cỡ khớp nhất (IoU) với khung đầu clip liếm chân & khung cuối clip đứng→ngồi
K["brace_sit"] = SIT_H / np.median(Hh["brace_sit"][:12]); K["brace_stand"] = ks(np.median(TA["brace_stand"][:12]))
for c, f in (("sit_idle", 0.91), ("roll", 0.93), ("yarn", 0.90), ("brace_stand", 1.06)): K[c] *= f      # đứng giữ thăng bằng: nhỏ hơn dáng đi ~6% (IoU với clip đi / đứng→ngồi)
print("stand units", round(ust, 1), {k: round(v, 4) for k, v in K.items()})

meta = {}
import flowlib
def shiftv(m, d, fill=0):      # dời mặt nạ theo chiều dọc d điểm ảnh (âm = lên), chỗ trống = fill
    d = int(round(d)); o = np.full_like(m, fill)
    if d < 0: o[:d] = m[-d:]
    elif d > 0: o[d:] = m[:-d]
    else: o[:] = m
    return o
def fix_top(M, G, MI, MG, P=360):
    """🦘 nhảy cao quá khung (đầu + chân trước ra khỏi mép trên ~1 giây): nới khung lên trên P điểm ảnh, các khung bị cắt dựng lại
       = khung đủ ngay trước / sau đoạn cắt, dời lên đúng độ cao thật (đo theo chân sau – phần vẫn thấy), biến hình dần từ khung trước sang khung sau"""
    pad = lambda L: [np.pad(m, ((P, 0), (0, 0))) for m in L]
    M, G = pad(M), pad(G); MI = [pad(x) for x in MI]; MG = [pad(x) for x in MG]
    n = len(M); cut = [bool(M[i][P:P + 2].any()) for i in range(n)]
    bot = [np.nonzero(m)[0].max() for m in M]
    i = 0
    while i < n:
        if not cut[i]: i += 1; continue
        j = i
        while j < n and cut[j]: j += 1
        a, b = max(0, i - 1), min(n - 1, j)
        Da, Db = sdf(M[a]), sdf(M[b])
        for t in range(i, j):
            w = min(1.0, max(0.0, ((t - a) / max(1, b - a) - 0.5) / 0.22 + 0.5)); w = w * w * (3 - 2 * w); da, db = bot[t] - bot[a], bot[t] - bot[b]      # giữ nguyên dáng trước / sau, chỉ hoà ở giữa (~20% đoạn) – hoà đều cả đoạn ra đầu cục
            sa, sb = shiftv(Da, da, 50), shiftv(Db, db, 50)      # vùng lộ ra khi dời = ngoài thân
            m = flowlib.clean((1 - w) * sa + w * sb < 0); M[t] = m
            G[t] = (shiftv(G[a], da) if w < 0.5 else shiftv(G[b], db)) & m
        for t in range(a, b):      # khung giữa trong đoạn dựng lại: trộn theo thời gian 2 khung chính kề
            D0, D1 = sdf(M[t]), sdf(M[t + 1]); ms, gs = [], []
            for q in range(1, len(MI[t]) + 1):
                u = q / (len(MI[t]) + 1); m = flowlib.clean((1 - u) * D0 + u * D1 < 0); ms.append(m); gs.append((G[t] if u < 0.5 else G[t + 1]) & m)
            MI[t], MG[t] = ms, gs
        print("fix_top", i, j, "a", a, "b", b, flush=True); i = j
    return M, G, MI, MG
def sdf(m): m = m.astype(np.uint8); return cv2.distanceTransform(1 - m, cv2.DIST_L2, 3) - cv2.distanceTransform(m, cv2.DIST_L2, 3)
for clip in ONLY:
    # 🎞 khung chính: mép làm mượt theo thời gian CÓ BÙ CHUYỂN ĐỘNG (luồng quang học, 1-2-1) – chân / đuôi chạy nhanh không bị nhoè như làm mềm 5 khung tại chỗ
    #    khung giữa (i+½): nội suy theo luồng quang học trên video gốc → 48 hình/giây, chân ở đúng vị trí giữa (trước nắn viền ở trình duyệt: chân dính cục, tai méo)
    import time; _t = time.time(); M, G, MI, MG = flowlib.build(flowlib.load(SRC, clip), SUB); print(clip, "flow build", round(time.time() - _t), "s", flush=True)
    if clip == "jump": M, G, MI, MG = fix_top(M, G, MI, MG)
    k = K[clip]; gy = ground_of(M) if clip not in ("stairs_down", "basket_in", "basket_out", "stairs_up") else float(np.percentile([np.nonzero(m)[0].max() for m in M], 97)); n = len(M)
    e0 = 0
    if clip in EDGE:
        for i in range(n):
            if not (M[i][:, :3].any() or M[i][:, -3:].any()): e0 = i; break
    HH = Hh[clip].mean()
    tor = [torso(m, HH) for m in M]
    loop = clip in LOOPS
    if loop: ax = smooth([t[0] for t in tor], 25)          # vòng lặp: mốc = tâm thân làm mượt 1 giây → không trôi, giữ nhịp lắc tự nhiên
    elif clip in ROOT: ax = smooth([t[0] for t in tor], 9)  # đi xa trong khung: mốc chạy theo thân (làm mượt ~⅓ giây), đường đi ghi riêng (rx)
    else: ax = np.full(n, tor[e0][0])                        # chuyển dáng / quay: máy quay đứng yên → giữ đúng chuyển động thật; độ dời cuối clip trả về dx
    # ---- cắt đoạn có chuyển động (clip chuyển dáng dài 8 giây nhưng động tác chỉ vài giây)
    a0, a1 = 0, n - 1
    if not loop:
        act = smooth(activity(M), 5); thr = 0.12 * act.max()
        on = np.nonzero(act > thr)[0]; a0 = max(e0, on[0] - 4); a1 = n - 1 if clip in KEEP_TAIL else min(n - 1, on[-1] + 4)
    # ---- vòng lặp: chọn khung cuối khớp khung đầu nhất (mặt nạ chồng khít sau khi đặt mốc)
    def nm(i):
        m = M[i]; sx = int(round(ax[i] - ax[0])); return np.roll(m, -sx, axis=1)
    if loop:
        best = None
        for s in range(0, 24):
            for e in range(n - 40, n):
                if e - s < 72: continue
                A_, B_ = nm(s), nm(e); iou = (A_ & B_).sum() / max(1, (A_ | B_).sum())
                if not best or iou > best[0]: best = (iou, s, e)
        print(clip, "loop iou", round(best[0], 3), best[1:]); a0, a1 = best[1], best[2] - 1
    if loop:      # nối vòng mượt: 10 khung cuối biến hình dần (trường khoảng cách có dấu) sang 10 khung ngay trước khung đầu → hết giật ở chỗ nối
        def sdf(m): m = m.astype(np.uint8); return cv2.distanceTransform(1 - m, cv2.DIST_L2, 3) - cv2.distanceTransform(m, cv2.DIST_L2, 3)
        NB = 10
        for q in range(NB):
            i = a1 - NB + 1 + q; j = a0 - NB + q
            if j < 0: continue
            w = (q + 1) / (NB + 1); sh = int(round(ax[j] - ax[i]))
            mj = np.roll(M[j], -sh, axis=1); gj = np.roll(G[j], -sh, axis=1)
            M[i] = ((1 - w) * sdf(M[i]) + w * sdf(mj) < 0).astype(np.uint8)
            G[i] = (G[i] if w < 0.5 else gj) & M[i]
        for i in range(max(a0, a1 - NB), a1):      # khung giữa trong đoạn đã hoà: trộn theo thời gian 2 khung chính kề nhau (luồng video không còn khớp)
            sh = int(round(ax[i + 1] - ax[i])); mj = np.roll(M[i + 1], -sh, axis=1); d0, d1 = sdf(M[i]), sdf(mj)
            MI[i] = [((1 - u) * d0 + u * d1 < 0).astype(np.uint8) for u in [q / (SUB + 1) for q in range(1, SUB + 1)]]; MG[i] = [G[i] & x for x in MI[i]]
    # 👁 mắt ỔN ĐỊNH: hình bầu dục cỡ cố định cả clip (trung vị), tâm làm mượt 3 khung – trước đồ theo đốm màu từng khung → mắt to nhỏ, méo, chớp tắt
    # 👁 MẮT VẼ LẠI: không khoét lỗ / tô vàng theo đốm màu từng khung nữa (lúc to lúc nhỏ, lúc có lúc mất → nhấp nháy);
    #    chỉ ghi VỊ TRÍ 2 mắt (mắt gần = trái, mắt xa = phải khi mèo nhìn nghiêng ¾), lấp chỗ mất ≤ 8 khung, bỏ đoạn hiện < 5 khung, làm mượt 5 khung
    EY = [eyes_of(M[i], G[i], None) for i in range(n)]
    ew = np.median([e[0][2] for e, _ in EY if e]) if any(e for e, _ in EY) else 14; eh = np.median([e[0][3] for e, _ in EY if e]) if any(e for e, _ in EY) else 18
    def track(sel):
        T = [None] * n
        for i in range(n):
            E = sorted(EY[i][0], key=lambda e: e[0])
            if sel == 0 and E: T[i] = (E[0][0] - ax[i], E[0][1])
            if sel == 1 and len(E) == 2: T[i] = (E[1][0] - ax[i], E[1][1])
        idx = [i for i in range(n) if T[i] is not None]
        for a, b in zip(idx, idx[1:]):
            if 1 < b - a <= 9:
                for j in range(a + 1, b): u = (j - a) / (b - a); T[j] = (T[a][0] + (T[b][0] - T[a][0]) * u, T[a][1] + (T[b][1] - T[a][1]) * u)
        i = 0
        while i < n:
            if T[i] is None: i += 1; continue
            j = i
            while j < n and T[j] is not None: j += 1
            if j - i < 5:
                for q in range(i, j): T[q] = None
            i = j
        O = [None] * n
        for i in range(n):
            if T[i] is None: continue
            P = [T[j] for j in range(i - 2, i + 3) if 0 <= j < n and T[j] is not None]
            O[i] = (np.mean([p[0] for p in P]), np.mean([p[1] for p in P]))
        return O
    E1, E2 = track(0), track(1)
    F = []; eyesN = 0; faces = []
    for i in range(a0, a1 + 1):
        m = M[i]; right = EY[i][1]; faces.append(right)
        gm = G[i] & (1 - eye_blobs(m, G[i]))
        T = (lambda x, y, i=i: ((x - ax[i]) * k, (y - gy) * k))
        ps = polys_of(m, np.zeros_like(m), gm, T)
        ys, xs = np.nonzero(m)
        e = None
        if E1[i] is not None:
            e = [int(round(E1[i][0] * k)), int(round((E1[i][1] - gy) * k))]
            if E2[i] is not None: e += [int(round(E2[i][0] * k)), int(round((E2[i][1] - gy) * k))]
        eyesN += e is not None
        F.append([int(round((xs.max() - xs.min()) * k)), int(round((ys.max() - ys.min()) * k)), e, ps])
    # khung giữa: i+½ cho i = a0 … a1-1 (vòng lặp: thêm khung nối a1 → a0)
    MF = []
    def eyemid(i, j, u):
        if E1[i] is None or E1[j] is None: return None
        L = lambda a, b: a + (b - a) * u
        e = [int(round(L(E1[i][0], E1[j][0]) * k)), int(round((L(E1[i][1], E1[j][1]) - gy) * k))]
        if E2[i] is not None and E2[j] is not None: e += [int(round(L(E2[i][0], E2[j][0]) * k)), int(round((L(E2[i][1], E2[j][1]) - gy) * k))]
        return e
    for i in range(a0, a1 + (1 if loop else 0)):
        j = i + 1 if i < a1 else a0
        if i < a1: subs = list(zip(MI[i], MG[i]))
        else:
            sh = int(round(ax[j] - ax[i])); mj = np.roll(M[j], -sh, axis=1); d0, d1 = sdf(M[i]), sdf(mj); subs = []
            for q in range(1, SUB + 1): u = q / (SUB + 1); m = ((1 - u) * d0 + u * d1 < 0).astype(np.uint8); subs.append((m, G[i] & m))
        for q, (m, g) in enumerate(subs):
            u = (q + 1) / (SUB + 1); axm = ax[i] + (ax[j] - ax[i]) * u
            gm = g & (1 - eye_blobs(m, g)); T = (lambda x, y, axm=axm: ((x - axm) * k, (y - gy) * k))
            ys, xs = np.nonzero(m)
            MF.append([int(round((xs.max() - xs.min()) * k)), int(round((ys.max() - ys.min()) * k)), eyemid(i, j, u), polys_of(m, np.zeros_like(m), gm, T)])
    last = a1
    dx = float((tor[last][0] - ax[last]) * k) if not loop else 0.0
    # tốc độ chân (đơn vị / khung): chân chạm đất trôi ngược chiều đi với đúng tốc độ mèo (máy quay bám theo mèo)
    upf = None
    if clip in ("walk", "run", "stalk"):
        v = []
        for i in range(a0 + 1, a1 + 1):
            def paws(j):
                m = M[j][int(gy) - 10:int(gy) + 3, :]; n2, lab, st, cen = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
                return [cen[q][0] - ax[j] for q in range(1, n2) if st[q, 4] > 30]
            p0, p1 = paws(i - 1), paws(i)
            for x1 in p1:
                if not p0: break
                x0 = min(p0, key=lambda z: abs(z - x1));
                if -25 < x1 - x0 < -1: v.append(x0 - x1)
        upf = float(np.median(v) * k) if v else None
        print(clip, "paw samples", len(v), "upf", upf)
    tx = [round(float((tor[i][0] - ax[i]) * k), 1) for i in range(a0, a1 + 1)]      # tâm thân từng khung (đơn vị) – clip chuyển dáng cắt giữa chừng vẫn biết mèo đã dời bao nhiêu
    ex = {}
    U = lambda x, y: [round(float((x - ax[a0]) * k), 1), round(float((y - gy) * k), 1)]      # điểm ảnh → đơn vị (gốc = mốc khung đầu, mặt đất y = 0)
    if clip in ROOT: ex["rx"] = [round(float((ax[i] - ax[a0]) * k), 1) for i in range(a0, a1 + 1)]
    if clip in STAIR:
        sg = STAIR[clip]; off = sg["edge"] - gy      # phối cảnh: mép trước bậc thấp hơn chỗ chân đứng đúng bằng mép sàn − mặt đất
        ex["sg"] = [U(x0, y - off)[:1] + U(x1, y - off) for x0, x1, y in sg["steps"]]      # [x trái, x phải, cao (âm = lên)]
    if clip in ("scratch", "basket_in", "basket_out", "yarn"):
        P = props_of(clip, n)
        if clip == "yarn":      # cuộn len chạy theo từng khung: tâm + bán kính (bán kính cố định = trung vị lúc thấy rõ), lúc bị che thì nội suy
            full = [p for p in P if p and p[4] > 0.6 * max(q[4] for q in P if q)]; R = np.median([(p[2] - p[0] + p[3] - p[1]) / 4 for p in full])
            C = []
            for p in P:
                if p and p[4] > 0.35 * np.pi * R * R: C.append(((p[0] + p[2]) / 2, p[3] - R) if p[4] < 0.8 * np.pi * R * R else ((p[0] + p[2]) / 2, (p[1] + p[3]) / 2))
                else: C.append(None)
            idx = [i for i in range(n) if C[i] is not None]
            for i in range(n):
                if C[i] is None:
                    a = max([j for j in idx if j < i], default=None); b = min([j for j in idx if j > i], default=None)
                    if a is None: C[i] = C[b]
                    elif b is None: C[i] = C[a]
                    else: u = (i - a) / (b - a); C[i] = (C[a][0] + (C[b][0] - C[a][0]) * u, C[a][1] + (C[b][1] - C[a][1]) * u)
            cx = smooth([c[0] for c in C], 5); cy = smooth([c[1] for c in C], 5)
            ex["pb"] = [U(cx[i], cy[i]) for i in range(a0, a1 + 1)]; ex["pr"] = round(float(R * k), 1)
        else:      # trụ cào / rổ đứng yên: khung lớn nhất thấy rõ (trung vị các khung lộ ≥ 90% diện tích lớn nhất)
            A_ = max(p[4] for p in P if p); B_ = [p for p in P if p and p[4] > 0.9 * A_]
            x0, y0, x1, y1 = [float(np.median([p[q] for p in B_])) for q in range(4)]
            ex["pp"] = U(x0, y0) + U(x1, y1)
    js = {"n": len(F), "loop": loop, "fps": 24, "pe": 1, "ms": SUB, **ex, "m": MF, "es": [round(float(ew * k), 1), round(float(eh * k), 1)], "dx": round(dx, 1), "upf": round(upf, 3) if upf else None, "tx": tx, "f": F}
    s = json.dumps(js, separators=(",", ":"))
    open(f"{OUT}/{clip}.json", "w").write(s)
    meta[clip] = {"frames": len(F), "a0": a0, "a1": a1, "k": k, "dx": round(dx, 1), "upf": upf, "eyes": eyesN, "faceR_start": faces[0], "faceR_end": faces[-1], "kb": round(len(s) / 1024)}
    print(clip, meta[clip])
json.dump(meta, open(f"{OUT}/meta_{'_'.join(ONLY) if len(ONLY) < 4 else 'all'}.json", "w"), indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))
