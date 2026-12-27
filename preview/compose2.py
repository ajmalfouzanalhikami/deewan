from PIL import Image, ImageDraw, ImageFont
import os

F = 'assets/fonts/NotoSerifMalayalam.ttf'
f_name = ImageFont.truetype(F, 46)
f_desc = ImageFont.truetype(F, 23)
f_cap = ImageFont.truetype(F, 20)

names = [
    ('കൈയെഴുത്ത് കടലാസ്', 'സെപിയ മഷിയും പഴയ കടലാസും: ഒരു കൈയെഴുത്ത് ഗ്രന്ഥത്തിന്റെ ചൂട്.'),
    ('പച്ചയും ക്രീമും', 'ആഴമുള്ള ഇസ്\u200cലാമിക ഹരിതവും ക്രീം നിറവും: ശാന്തവും ഗൗരവമുള്ളതും.'),
    ('നീലരാവും പൊന്നും', 'നീല രാത്രിയിൽ പൊൻ അക്ഷരങ്ങൾ: രാത്രി വായനയ്ക്ക് ഉറപ്പുള്ള ഇരുണ്ട ഭാവം.'),
    ('ദന്തവും കാവിമണ്ണും', 'വെളുത്ത പേപ്പറും കളിമണ്ണിന്റെ ചൂടും: ലളിതവും ഊഷ്മളവും.'),
    ('കല്ലും കരിയും', 'കല്ലിന്റെ നിറവും കരിയുടെ കറുപ്പും: നിർമ്മലവും മിനിമലും.'),
    ('സേജും അസ്ഥിയും', 'മങ്ങിയ പച്ചയും എല്ലിന്റെ വെളുപ്പും: മൃദുവായ, ശാന്തമായ വായന.'),
    ('കറുപ്പും ചുവപ്പും', 'വെള്ളത്തിൽ കറുത്ത അക്ഷരങ്ങൾ, ഒരു ചുവന്ന അടയാളം: കടുത്ത എഡിറ്റോറിയൽ ഭാവം.'),
    ('തോലെഴുത്തും അതിർവരമ്പും', 'പഴയ തോലെഴുത്തിന്റെ നിറവും ചുറ്റും ഒരു ജ്യാമിതീയ വരമ്പും.'),
    ('ആധുനിക എഡിറ്റോറിയൽ', 'വലിയ തലക്കെട്ടുകളും വായനയ്ക്ക് ഇടവും: സമകാലിക പത്രാധിപ ഭാവം.'),
    ('പുലരിയുടെ നിറം', 'മങ്ങിയ റോസും മണലും: പുലരിയുടെ മൃദുവായ വെളിച്ചം.'),
    ('നീല രേഖ', 'നേർത്ത നീല വരകളും കട്ടിയുള്ള തലക്കെട്ടും: അളന്നെഴുതിയ ഒരു പത്രാധിപ പേജ്.'),
    ('പേപ്പർ കറുപ്പ്', 'കറുത്ത മഷിയും കടും ചുവപ്പ് വരയും: വലിയ തലക്കെട്ടുകൾ, കൂടുതൽ വായ.'),
    ('ഇടവും അക്ഷരവും', 'നേർത്ത അക്ഷരങ്ങളും വിട്ടുള്ള ഇടവും: ശാന്തമായ, വായിക്കാൻ എളുപ്പമുള്ള പേജ്.'),
    ('ചെമ്പും വെള്ളിയും', 'ചെമ്പിന്റെ നിറവും വെള്ളി വരകളും: ഊഷ്മളമായ ഒരു എഡിറ്റോറിയൽ ഭാവം.'),
    ('കോളം', 'ഇടുങ്ങിയ കോളവും പച്ചകലർന്ന നീല വരകളും: മാസികയുടെ വായന.'),
    ('വെളുത്ത ഇരുൾ', 'വെളുപ്പിൽ കറുപ്പ് മാത്രം: അലങ്കാരമില്ലാത്ത, കടുത്ത വായന.'),

]


def framed(im, box, radius=10):
    w, h = box[2] - box[0], box[3] - box[1]
    im = im.convert('RGB').resize((w, h), Image.LANCZOS)
    mask = Image.new('L', (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    return im, mask


W, H = 1600, 880
os.makedirs('preview/out', exist_ok=True)
for i, (name, desc) in list(enumerate(names, start=1))[10:]:
    t = f't{i}'
    sheet = Image.new('RGB', (W, H), (244, 242, 236))
    d = ImageDraw.Draw(sheet)
    d.text((60, 44), f'{i}. {name}', font=f_name, fill=(26, 26, 26))
    d.text((60, 110), desc, font=f_desc, fill=(96, 94, 88))
    home = Image.open(f'/tmp/shots2/{t}-home.png')
    art = Image.open(f'/tmp/shots2/{t}-art-phone.png')
    desk = Image.open('/tmp/shots2/t1-about.png' if t == 't1' else f'/tmp/shots2/{t}-art-desk.png')
    for im, box in ((home, (60, 180, 300, 700)), (art, (330, 180, 570, 700))):
        f, m = framed(im, box)
        sheet.paste(f, (box[0], box[1]), m)
        d.rounded_rectangle([box[0], box[1], box[2] - 1, box[3] - 1], radius=10, outline=(210, 206, 196), width=2)
    db = (620, 180, 1520, 742)
    f, m = framed(desk, db, radius=8)
    sheet.paste(f, (db[0], db[1]), m)
    d.rounded_rectangle([db[0], db[1], db[2] - 1, db[3] - 1], radius=8, outline=(210, 206, 196), width=2)
    d.text((60, 714), 'ഫോൺ · ഹോം', font=f_cap, fill=(120, 116, 108))
    d.text((330, 714), 'ഫോൺ · ലേഖനം', font=f_cap, fill=(120, 116, 108))
    d.text((620, 756), 'ഡെസ്ക്ടോപ്പ് · എഴുത്തുകാരൻ പേജ് (ഫോട്ടോ)' if t == 't1' else 'ഡെസ്ക്ടോപ്പ് · ലേഖനം', font=f_cap, fill=(120, 116, 108))
    out = f'preview/out/theme-{i:02d}.png'
    sheet.save(out, 'PNG', optimize=True)
    print(out, os.path.getsize(out) // 1024, 'KB')
