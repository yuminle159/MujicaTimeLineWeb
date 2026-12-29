// 按工作簿生成的 hash_id 登记。没有配置的新访谈默认使用独立封面。
(() => {
  const series = {
    "live-0th-20230915": {"name": "0th LIVE 后首次全员访谈", "source": "Ave Mujica", "partial": false},
    "animate-202404": {"name": "佐佐木李子 × 高尾奏音", "source": "Animate Times", "partial": false},
    "yumemita-wa": {"name": "ゆめみたの WA！", "source": "梦限大对谈", "partial": true},
    "billboard-dgm-202611": {"name": "Diggy-MO’ 访谈", "source": "Billboard JAPAN", "partial": false}
  };
  const covers = {
    "KK084vBvyBK": {"label": "0th LIVE", "fit": "contain", "x": 50, "y": 50, "series_id": "live-0th-20230915", "part": "前篇", "part_order": 1},
    "bFRYIyvBbTN": {"label": "0th LIVE", "fit": "contain", "x": 50, "y": 50, "series_id": "live-0th-20230915", "part": "后篇", "part_order": 2},
    "MX8CI0pi7ii": {"label": "月刊ブシロード", "fit": "cover", "x": 50, "y": 12},
    "VXjlXSdRiCl": {"label": "Animate Times", "fit": "cover", "x": 50, "y": 24, "series_id": "animate-202404", "part": "前篇", "part_order": 1},
    "n7j1fu7Aamc": {"label": "Animate Times", "fit": "cover", "x": 50, "y": 24, "series_id": "animate-202404", "part": "中篇", "part_order": 2},
    "m58tZySEck6": {"label": "Animate Times", "fit": "cover", "x": 50, "y": 24, "series_id": "animate-202404", "part": "后篇", "part_order": 3},
    "ZiWd1iURLsj": {"label": "人物访谈", "fit": "cover", "x": 50, "y": 50},
    "B0F4USdjUL8": {"label": "リスアニ！", "fit": "cover", "x": 50, "y": 12},
    "jqNjeOrIDQb": {"label": "Anisama", "fit": "contain", "x": 50, "y": 50},
    "1UhshAZcpdF": {"label": "Elements", "fit": "contain", "x": 50, "y": 50},
    "NDm8tZaWJgu": {"label": "人物访谈", "fit": "contain", "x": 50, "y": 50},
    "0ZQv1f6v1zW": {"label": "リスパレ！", "fit": "contain", "x": 50, "y": 50},
    "IkCzVTtVY2g": {"label": "Animage", "fit": "contain", "x": 50, "y": 50},
    "7cN07OMmRb5": {"label": "Animedia", "fit": "contain", "x": 50, "y": 50},
    "wlMKzDwspiJ": {"label": "Voice Febri", "fit": "cover", "x": 50, "y": 12},
    "EGHiOMHcXyX": {"label": "リスパレ！", "fit": "contain", "x": 50, "y": 50},
    "jMMYWoo7SyP": {"label": "TVガイド", "fit": "contain", "x": 50, "y": 50},
    "HfJYreVxg8X": {"label": "リスアニ！LIVE", "fit": "contain", "x": 50, "y": 50},
    "tLoc6uej4kx": {"label": "Real Sound", "fit": "cover", "x": 50, "y": 24},
    "qDzrFr9bmoq": {"label": "ほんのひきだし", "fit": "contain", "x": 50, "y": 50},
    "z5RoHHmRCQl": {"label": "Animedia", "fit": "contain", "x": 50, "y": 50},
    "XWC9TpoB8FH": {"label": "Newtype", "fit": "contain", "x": 50, "y": 50},
    "9TlREJoMwD0": {"label": "Megami", "fit": "contain", "x": 50, "y": 50},
    "1IJVJGuLV6l": {"label": "Animage", "fit": "contain", "x": 50, "y": 50},
    "GD4zoTUXJoV": {"label": "Animedia", "fit": "contain", "x": 50, "y": 50},
    "vg0aUAR0CnH": {"label": "Completeness", "fit": "contain", "x": 50, "y": 50},
    "D8V8YJOLbPX": {"label": "音楽ナタリー", "fit": "contain", "x": 50, "y": 24},
    "DhvrDXRrWlS": {"label": "Real Sound", "fit": "cover", "x": 50, "y": 24},
    "2FZYuy0M8SZ": {"label": "Animage", "fit": "contain", "x": 50, "y": 50},
    "XXK9G8ZtCAS": {"label": "Animedia", "fit": "contain", "x": 50, "y": 50},
    "w3TAg0dpUjX": {"label": "Billboard JAPAN", "fit": "contain", "x": 50, "y": 50},
    "hloIGz0UBX8": {"label": "Concept Photobook", "fit": "contain", "x": 50, "y": 50},
    "Aci7jBwVNAv": {"label": "AnimeTV", "fit": "contain", "x": 50, "y": 50},
    "h1qjsxottE7": {"label": "Animedia", "fit": "contain", "x": 50, "y": 50},
    "8OooM0J1zZR": {"label": "Animate Times", "fit": "cover", "x": 50, "y": 24},
    "MYRb5diekKM": {"label": "読売新聞", "fit": "cover", "x": 50, "y": 0},
    "saUnq1gLG8h": {"label": "Fatiscriptum", "fit": "contain", "x": 50, "y": 50},
    "2KtTbpuZnmj": {"label": "Animate Times", "fit": "cover", "x": 50, "y": 24},
    "NyLKFVW5J3x": {"label": "Sound & Recording", "fit": "contain", "x": 50, "y": 50},
    "eoCADeAXqYd": {"label": "ゆめみたの WA！", "fit": "cover", "x": 50, "y": 24, "series_id": "yumemita-wa", "part": "第 2 回", "part_order": 1},
    "hHvY1EWykhY": {"label": "ゆめみたの WA！", "fit": "cover", "x": 50, "y": 24, "series_id": "yumemita-wa", "part": "第 5 回", "part_order": 2},
    "VsrmlhE1P27": {"label": "Animate Times", "fit": "cover", "x": 50, "y": 24},
    "U6fGBmDcYBr": {"label": "SUMMER SONIC", "fit": "contain", "x": 50, "y": 24},
    "EkCbuH7sivr": {"label": "Rolling Stone Japan", "fit": "contain", "x": 50, "y": 12},
    "f5ckErYJPuS": {"label": "SCREENα", "fit": "cover", "x": 50, "y": 24},
    "gUsOq9umi6w": {"label": "电影场刊", "fit": "contain", "x": 50, "y": 50},
    "yvFZ0YTSvaC": {"label": "ototoy", "fit": "cover", "x": 50, "y": 12},
    "b3R0inuR9IR": {"label": "リスアニ！", "fit": "cover", "x": 50, "y": 24},
    "YVI5sCAKAiJ": {"label": "Megami", "fit": "contain", "x": 50, "y": 50},
    "55LIbD9ToJD": {"label": "Billboard JAPAN", "fit": "contain", "x": 50, "y": 50, "series_id": "billboard-dgm-202611", "part": "前篇", "part_order": 1},
    "RVUjb3gBhhx": {"label": "Animedia", "fit": "contain", "x": 50, "y": 50},
    "M0XtVDMJWxX": {"label": "Billboard JAPAN", "fit": "contain", "x": 50, "y": 50, "series_id": "billboard-dgm-202611", "part": "中篇", "part_order": 2},
    "lIscTomQZxA": {"label": "Billboard JAPAN", "fit": "contain", "x": 50, "y": 50, "series_id": "billboard-dgm-202611", "part": "后篇", "part_order": 3}
  };

  function frame(id, src, date, small = false) {
    const spec = covers[id] || { fit: "cover", x: 50, y: 30 };
    const arch = !!spec.series_id;
    const wrapper = document.createElement("span");
    wrapper.className = "iv-frame" + (arch ? " iv-arch" : "") + (small ? " iv-thumb" : "");
    const photo = document.createElement("span");
    photo.className = "iv-photo";
    wrapper.append(photo);
    if (src) {
      const image = document.createElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.addEventListener("error", () => {
        if (image.dataset.fixed) return;
        image.dataset.fixed = "true";
        image.src = window.missingImage;
      });
      image.src = src;
      image.style.objectPosition = spec.x + "% " + spec.y + "%";
      if (spec.fit === "contain") {
        photo.classList.add("iv-fit");
        if (spec.series_id === "billboard-dgm-202611") photo.classList.add("iv-print");
        const fill = image.cloneNode();
        fill.className = "iv-fill";
        photo.append(fill);
      }
      photo.append(image);
    }
    if (!arch && !small) {
      const caption = document.createElement("span");
      caption.className = "iv-caption";
      const time = document.createElement("time");
      time.textContent = date.replaceAll("/", ".");
      caption.append(spec.label || "Interview", time);
      photo.append(caption);
    }
    return wrapper;
  }
  window.InterviewCovers = { covers, series, frame };
})();
