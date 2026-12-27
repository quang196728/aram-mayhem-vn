"""Resolve the localized, short Mayhem tooltips. Don't guess live scaling values."""
import re

# Tooltips referencing values calculated by the client need an independent summary.
NOTES = {
    1018: 'Nhận lá chắn khi làm bất động hoặc sa lầy tướng địch.',
    1048: 'Kỹ năng có thể gây chí mạng. Nhận thêm tỉ lệ chí mạng.',
    1058: 'Mỗi đòn đánh trúng giảm hồi chiêu kỹ năng 1,25 giây.',
    1071: 'Tăng mạnh tầm đánh.',
    1097: 'Nhận thêm sức mạnh phép thuật.',
    1103: 'Nhận 100 điểm hồi kỹ năng cho Q.',
    1115: 'Tăng rất nhiều tầm đánh.',
    1150: 'Nhận 100 điểm hồi kỹ năng cho W.',
    1151: 'Nhận 100 điểm hồi kỹ năng cho E.',
    1154: 'Tham gia hạ gục đủ số lần yêu cầu để nhận Xẻng Vàng.',
    1170: 'Tăng tầm đánh.',
    1214: 'Kỹ năng xoay nhận 30 điểm hồi kỹ năng và gây thêm sát thương. Chiêu cuối được tăng sát thương nhiều hơn.',
    1314: 'Nhận sức mạnh thích ứng trong 3 giây khi được tạo lá chắn. Hồi chiêu 5 giây.',
    1324: 'Tăng sức mạnh hồi máu và lá chắn theo giáp và kháng phép cộng thêm.',
    1325: 'Mất 30% máu tối đa để gây thêm sát thương chuẩn.',
    1375: 'Làm bất động tướng địch để tăng 30 máu tối đa. Nếu chọn ở lượt hai, bạn nhận sẵn một lượng máu.',
    1415: 'Khi gây sát thương kỹ năng, bắn thêm tên lửa gây sát thương phép. Nhận 25% tỉ lệ chí mạng.',
    2009: 'Nhận thêm tỉ lệ chí mạng và tốc độ đánh.',
    2010: 'Đòn chí mạng áp dụng hiệu ứng đòn đánh thêm một lần. Nhận thêm tỉ lệ chí mạng.',
    2016: 'Đòn đánh trúng gây thêm sát thương phép có thể chí mạng.',
    2055: 'Dùng kỹ năng được cường hóa đánh trúng tướng địch để tăng cấp nhiệm vụ. Mỗi cấp giúp bắn thêm đường đạn.',
    2076: 'Nhận thêm giáp và kháng phép khi gây sát thương lên tướng địch bằng kỹ năng được cường hóa.',
    2096: 'Tăng tầm đánh và tốc độ đánh trong thời gian tác dụng của kỹ năng được cường hóa.',
    2100: 'Dùng kỹ năng được cường hóa đánh trúng tướng địch để tích lũy điểm hồi cho kỹ năng đó.',
    2103: 'Bắn tỉa tướng địch bằng kỹ năng để hoàn thành nhiệm vụ và gọi thiên thạch gây sát thương phép diện rộng.',
    2116: 'Đánh trúng tướng địch bằng kỹ năng được cường hóa để tăng vĩnh viễn sát thương của kỹ năng đó.',
    2127: 'Khuếch đại sát thương từ trang bị và lõi nâng cấp.',
    2132: 'Nhận hút máu toàn phần.',
    2134: 'Nhận phép bổ trợ tạo vùng tăng tốc độ di chuyển và điểm hồi kỹ năng. Khi bạn ở trong vùng, nó bắn ra các đường đạn.',
    2138: 'Dùng kỹ năng được cường hóa đánh trúng tướng để nhận giáp hoặc kháng phép trong 6 giây. Có thể cộng dồn.',
    2140: 'Kỹ năng trúng đích kích hoạt Chém Lan, tăng hút máu của Rìu Mãng Xà. Nhận 500 vàng.',
    2143: 'Giảm hồi chiêu trên mỗi mục tiêu của Giáo Thiên Ly và hồi máu theo lượng máu đã mất. Nhận thêm vàng.',
    2157: 'Vũ Điệu Tử Thần trì hoãn nhiều sát thương hơn và hồi nhiều máu hơn ngay khi tham gia hạ gục. Nhận thêm vàng.',
    3018: 'Nhận thêm sức mạnh công kích và sát thương chí mạng. Chuyển đổi tốc độ đánh thành sát thương chí mạng.',
    3039: 'Khi máu xuống thấp, phát ra sóng đẩy lùi và gây sát thương lên kẻ địch, đồng thời hồi máu cho đồng minh xung quanh.',
    3049: 'Sau khi dùng kỹ năng, đòn đánh kế tiếp gây thêm sát thương vật lý lên các kẻ địch ở gần.',
    3051: 'Chuyển một phần năng lượng đã dùng thành lá chắn trong 1,5 giây.',
    3053: 'Kỹ năng được cường hóa cho thêm máu và làm chậm kẻ địch ở gần. Tham gia hạ gục để tăng vĩnh viễn hiệu ứng.',
    3055: 'Nhận thêm điểm hồi chiêu cuối.',
    3060: 'Điểm hồi kỹ năng tăng sát thương cho kỹ năng được cường hóa thay vì giảm thời gian hồi của nó.',
    3063: 'Nhận thêm sát lực và chuyển máu cộng thêm thành sát lực.',
    3079: 'Thay một phép bổ trợ bằng Khúc Vũ Tử Thần. Tốc biến về phía trước và trở nên bất tử. Phải tham gia hạ gục trong 5 giây để sống sót.',
    3094: 'Nhận thêm sức mạnh phép thuật.',
    3123: 'Kỹ năng được cường hóa có thể chí mạng. Nhận thêm tỉ lệ chí mạng.',
    3129: 'Định kỳ, đòn đánh tiếp theo gây thêm sát thương vật lý và hồi máu. Dùng kỹ năng giúp giảm hồi chiêu của hiệu ứng.',
    3150: 'Gió Giật của Quyền Trượng Bão Tố phát nổ diện rộng và gây sát thương phép theo máu tối đa. Vụ nổ đánh dấu mục tiêu. Nhận thêm vàng.',
    3163: 'Hồi máu hoặc tạo lá chắn cho đồng minh để tích bướm. Khi đủ bướm, gây sát thương lên tướng địch để phóng bướm gây sát thương phép.',
    3263: 'Tăng giáp, kháng phép và kháng hiệu ứng. Các chỉ số tăng thêm khi còn ít máu.',
    3264: 'Nhận kháng phép và khuếch đại kháng phép cộng thêm.',
    3265: 'Nhận giáp và khuếch đại giáp cộng thêm.',
}
for offset, key in enumerate("QWER"):
    NOTES[3170 + offset] = f'{key} nhận 20 điểm hồi kỹ năng, tăng 10% sát thương, hồi máu và lá chắn.'


def plain(text):
    text = re.sub(r'<br\s*/?>', ' ', text, flags=re.I)
    text = re.sub(r'<rules>.*?</rules>|<[^>]*>|%i:[^%]*%', '', text, flags=re.S)
    return ' '.join(text.split()).replace(' .', '.').strip()


def describe(row, mode, strings):
    ident = row["AugmentPlatformId"]
    if ident in NOTES:
        return NOTES[ident]
    spell = mode.get(row.get('RootSpell', ''), {}).get('mSpell', {})
    values = {x['name'].lower(): x['values'][1] for x in spell.get('DataValues', []) if x.get('values')}

    def subnum(m):
        k, _, mul = m[1].lower().partition('*')
        if k in values and (not mul or mul.isnumeric()):
            return str(round(values[k]*float(mul or 1), 2)).removesuffix('.0').replace('.', ',')
        return m[0]

    s = plain(strings.get(row.get('DescriptionTra', '').lower(), ''))
    s = re.sub(r'@([^@]+)@', subnum, s)
    s = re.sub(r'{{\s*Item_Keyword_OnHit\s*}}', 'trên đòn đánh', s, flags=re.I)
    s = re.sub(r'{{SpellName}}', 'kỹ năng được cường hóa', s, flags=re.I)
    if not s or '@' in s or '{' in s:
        # New patches may introduce formulas that require live game state.
        return 'Xem chi tiết hiệu ứng và chỉ số của lõi này trong trò chơi.'
    return s
