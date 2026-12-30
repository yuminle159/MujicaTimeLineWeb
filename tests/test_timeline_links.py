import unittest

from openpyxl import Workbook

from generate_all import collect_timeline_events, timeline_entries, resolve_something_new
from timeline_checks import check_timeline
from timeline_links import ArchiveLinks


class TimelineLinkTests(unittest.TestCase):
    def setUp(self):
        self.wb = Workbook()
        self.t = self.wb.active
        self.t.title = 'timeline'
        self.t.append(['date', 'title', 'category', 'description', 'tag', 'media_type',
                       'media_src', 'media_caption', 'media_url', 'media_title', 'Group'])
        sheet = self.wb.create_sheet('interview')
        sheet.append(['title', 'interviewee', 'date', 'if_translated'])
        sheet.append(['Animedia 2025年2月号 访谈', '渡濑结月', '2025/1/9', 'yes'])
        self.programs = self.wb.create_sheet('programs')
        self.programs.append(['program_id', 'program', 'episode', 'date', 'title'])
        self.programs.append(['tv-1', 'バンドリ！TV LIVE', '#1', '2025/01/09', '第1回'])
        self.event = ['2025/1/9', 'アニメディア 2025年2月号 发售', 'organization', '', 'book']

    def test_issue_and_shared_route(self):
        detail, = ArchiveLinks(self.wb).resolve(self.event, [])
        self.assertTrue(detail['translated'])
        latest, = resolve_something_new(self.wb, [{
            'show': '1', 'content_type': 'interview', 'content_ref': detail['title'],
            'update_date': '2026/12/30'}])
        self.assertEqual(detail['href'], latest['href'])
        self.wb['interview'].append(['Animedia 2025年2月号 后篇', '其他', '2025/1/9', 'no'])
        self.assertFalse(ArchiveLinks(self.wb).resolve(self.event, []))

    def test_physical_single_and_album_link_to_release_only(self):
        songs = self.wb.create_sheet('songs')
        songs.append(['song_name', 'song_name_jp'])
        songs.append(['Vertigo', 'Vertigo'])
        releases = self.wb.create_sheet('discography_releases')
        releases.append(['release_id', 'title', 'release_date'])
        for kind in ('Single', 'Mini Album'):
            releases.append([kind, kind + '「Vertigo」', '2027/1/27'])
        links = ArchiveLinks(self.wb)
        for kind in ('Single', 'Mini Album'):
            event = ['2027/1/27', kind + '「Vertigo」发售', 'organization', '', 'album']
            self.assertEqual([v['type'] for v in links.resolve(event, [])], ['discography'])
        song = ['2026/12/18', '「Vertigo」公开', 'organization', '', 'single']
        self.assertEqual([v['type'] for v in links.resolve(song, [])], ['song'])

    def test_personal_program_requires_exact_date_and_episode(self):
        event = ['2025/1/9', '弄李 出演「バンドリ TV LIVE 2025」＃1', 'personal', '', 'business_mjc']
        links = ArchiveLinks(self.wb)
        self.assertEqual(links.resolve(event, [])[0]['href'], 'programs/index.html#program=tv-1')
        event[0] = '2025/1/10'
        self.assertFalse(links.resolve(event, []))

    def test_grouped_many_links_do_not_change_event_id(self):
        self.t.append(self.event + ['link', '', '', 'https://example.org', '来源', 'g'])
        self.t.append(['2025/1/10'] + self.event[1:] + ['','','','','','g'])
        before = list(timeline_entries(collect_timeline_events(self.wb)))
        for kind, ref in [('program','tv-1'), ('interview','Animedia 2025年2月号 访谈')]:
            self.t.append(self.event + ['internal', kind, '', '', ref, 'g'])
        self.assertEqual(check_timeline(self.t, '.'), [])
        events = collect_timeline_events(self.wb)
        self.assertEqual(before, list(timeline_entries(events)))
        event, = events
        targets = ArchiveLinks(self.wb).resolve(event, events[event])
        self.assertEqual([r['type'] for r in targets], ['program', 'interview'])

    def test_reject_broken_repeated_and_gallery_refs(self):
        for k, ref in [('program','tv-1'), ('program','tv-1'), ('program','unknown'),
                       ('gallery','foo.webp'), ('live','')]:
            self.t.append(self.event + ['internal', k, '', '', ref])
        errors = [loc for level, loc, _ in check_timeline(self.t, '.') if level == 'ERROR']
        self.assertCountEqual(errors, ['timeline!3','timeline!4','timeline!5','timeline!6'])

