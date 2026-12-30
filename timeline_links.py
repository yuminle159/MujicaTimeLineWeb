"""One-way links from timeline events to published archive details."""
import re
import unicodedata
from collections import defaultdict

from generate_all import detail_indexes, detail_target, something_new_date_key

KINDS = ('live', 'discography', 'song', 'program', 'interview')
PUBLICATIONS = {
    'アニメディア': 'animedia', 'アニメージュ': 'animage', 'ニュータイプ': 'newtype',
    'メガミマガジン': 'megami', 'サウンド&レコーディング・マガジン': 'sound&recordingmagazine',
}


def compact(text):
    text = re.sub(r'\s+', '', unicodedata.normalize('NFKC', text)).casefold()
    for jp, name in PUBLICATIONS.items():
        text = text.replace(jp, name)
    return text


class ArchiveLinks:
    def __init__(self, wb, kinds=KINDS):
        self.index, self.duplicates = detail_indexes(wb, set(kinds).intersection(KINDS))
        self.by_name = defaultdict(set)
        for kind, rows in self.index.items():
            for ref, row in rows.items():
                names = {
                    'song': [ref, row.get('song_name_jp')],
                    'live': [ref],
                    'program': [row.get('title')],
                    'discography': [row.get('title'), row.get('title_jp')],
                    'interview': [ref],
                }[kind]
                for name in filter(None, names):
                    self.by_name[kind, compact(name)].add(ref)
                if kind == 'program' and compact(row['program']) == 'バンドリ!tvlive':
                    self.by_name[kind, compact(row.get('episode', ''))].add(ref)
                if kind == 'interview':
                    issue = re.match(r'[^\d]+?\d{4}年\d{1,2}月号', compact(ref))
                    if issue:
                        self.by_name[kind, issue[0]].add(ref)

    def error(self, kind, ref):
        if kind not in KINDS:
            return f'未知站内档案类型 {kind!r}'
        if ref in self.duplicates[kind]:
            return f'{kind} 引用不唯一：{ref}'
        if ref not in self.index[kind]:
            return f'找不到 {kind} 档案：{ref}'

    def automatic(self, event):
        date, title, _, _, tag = event
        name = compact(title)

        def unique(kind, key, date_field=None):
            refs = self.by_name.get((kind, key), ())
            if not key or len(refs) != 1:
                return
            ref = next(iter(refs))
            if self.error(kind, ref):
                return
            if date_field:
                day = something_new_date_key(date)
                target = self.index[kind][ref].get(date_field, '')
                if not day[0] or day != something_new_date_key(target):
                    return
            yield kind, ref

        if tag == 'single':
            for song in re.findall('「([^」]+)」', name):
                yield from unique('song', song)
        if tag in ('oml', 'fes', 'bandori_fes'):
            yield from unique('live', name.removeprefix('avemujica出演'), 'live_date')
        if tag in ('album', 'single'):
            yield from unique('discography', name.removesuffix('发售'), 'release_date')
        if tag == 'book':
            yield from unique('interview', name.removesuffix('发售'))
        tv = re.search(r'バンドリ!?tvlive(?:\d{4})?」?(#\d+)', name)
        if tv:
            yield from unique('program', tv[1], 'date')
        elif tag in ('program', 'business_mjc'):
            yield from unique('program', name.split('出演')[-1], 'date')

    def resolve(self, event, media):
        manual = [(m['kind'], m['ref']) for m in media if m['type'] == 'internal']
        refs = dict.fromkeys(manual)
        # Explicit rows take precedence per archive type, including multi-day concerts.
        overridden = {kind for kind, _ in manual}
        for kind, ref in self.automatic(event):
            if kind not in overridden:
                refs[kind, ref] = None
        result = []
        for kind, ref in refs:
            error = self.error(kind, ref)
            if error:
                raise ValueError(error)
            row = self.index[kind][ref]
            item = detail_target(kind, ref, row)
            if kind == 'program' and (not row.get('title') or re.fullmatch(r'初回放送|第\d+回|#\d+', row['title'])):
                item['title'] = row['program'] + ' ' + (row.get('title') or row.get('episode', ''))
            if kind == 'interview':
                item['translated'] = row.get('if_translated', '').lower() == 'yes'
            result.append({k: item[k] for k in ('type', 'title', 'href', 'image', 'translated') if k in item})
        return result

