# Puts new paintings into the packs, as cards the game prints itself: python3 tools/paintings.py <folder> [pictures|films|rows ...]     Needs Pillow, onnxruntime and ffmpeg.
# The folder: cards.json ({ cards: [{ id, pack, rung, name, line, fx, her }] }), <id>.png for each (3:4), films/<id>.mp4 for a movie. DEPTH=<file>: the model that tells near from far, depth.onnx.
# Afterwards: a line for each pack in PACK_CONTENTS (game/data/pack-list.js), places in PICTURE_PLACES (game/data/prints-painted.js), node tools/print.cjs <ids>, node site/og.mjs.
import json
import os
import subprocess
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageFilter

import piece_lists

CARDS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../game/art/cards/')
SCENE = (960, 1280)
DEPTH = (672, 896)
MOVIE = 6  # a rung, see RUNGS in game/rules/packs/rarity.js
KIND_OF_RUNG = [0, 1, 2, 3, 4, 8, 8]  # special art and movies are made as ultra rare
GROUND = 0.7  # below this the ground comes up to the eye. It must not decide what is near, or Pepper is only half near and looks smudged
HER_DEPTH = 0.72
MODEL_WIDTH = 518
MODEL_STEP = 14  # the model wants sides that can be divided by this


def save(picture, to, quality):
    picture.save(to + '.tmp', 'WEBP', quality=quality, method=6)
    os.replace(to + '.tmp', to)


def depth_of(picture, model, her=None):
    """How near everything is, white for near. her: a point on Pepper, 0 to 1, when the model takes something else for the nearest."""
    wanted = model.get_inputs()[0]
    width, height = MODEL_WIDTH, round(picture.height / picture.width * MODEL_WIDTH / MODEL_STEP) * MODEL_STEP
    if isinstance(wanted.shape[2], int):
        width = height = wanted.shape[2]
    dots = np.asarray(picture.resize((width, height), Image.BICUBIC), np.float32) / 255
    dots = (dots - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    near = model.run(None, {wanted.name: dots.transpose(2, 0, 1)[None].astype(np.float32)})[0].squeeze()
    low, high = np.percentile(near, 1), np.percentile(near[: round(len(near) * GROUND)], 97)
    if her:
        row, column = round(her[1] * (len(near) - 1)), round(her[0] * (near.shape[1] - 1))
        high = low + (near[row, column] - low) / HER_DEPTH
    gray = Image.fromarray((np.clip((near - low) / (high - low), 0, 1) * 255).astype('uint8'))
    return gray.resize(DEPTH, Image.BICUBIC).filter(ImageFilter.GaussianBlur(2))


def pictures(folder, cards):
    import onnxruntime

    model = onnxruntime.InferenceSession(os.environ.get('DEPTH', 'depth.onnx'))
    for card in cards:
        card_id = card['id']
        painting = Image.open(f'{folder}{card_id}.png').convert('RGB').resize(SCENE, Image.LANCZOS)
        save(painting, f'{CARDS}large/{card_id}-b.webp', 84)
        save(depth_of(painting, model, card.get('her')), f'{CARDS}depth/{card_id}.webp', 80)


def film(job):
    """The film, and its sound beside it."""
    source, card_id = job
    ffmpeg = ['ffmpeg', '-v', 'error', '-y', '-i', source]
    sound = ['-vn', '-af', 'loudnorm=I=-19:TP=-2:LRA=11,afade=t=in:d=0.05', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k']
    moving = ['-an', '-vf', 'scale=760:-2', '-c:v', 'libx264', '-crf', '31', '-preset', 'medium', '-pix_fmt', 'yuv420p']
    subprocess.run([*ffmpeg, *sound, f'{CARDS}large/{card_id}.mp3'], check=True)
    subprocess.run([*ffmpeg, *moving, '-movflags', '+faststart', f'{CARDS}large/{card_id}.mp4'], check=True)


def main():
    folder = os.path.join(sys.argv[1], '')
    steps = sys.argv[2:] or ['pictures', 'films', 'rows']
    with open(folder + 'cards.json', encoding='utf-8') as f:
        cards = json.load(f)['cards']
    if 'pictures' in steps:
        pictures(folder, cards)
    if 'films' in steps:
        with Pool(3) as pool:
            pool.map(film, [(f'{folder}films/{card["id"]}.mp4', card['id']) for card in cards if card['rung'] == MOVIE])
    if 'rows' in steps:
        piece_lists.add_pieces(
            [
                [card['id'], card['name'], card['pack'], KIND_OF_RUNG[card['rung']], card.get('fx', 0), 'v' if card['rung'] == MOVIE else 'd']
                for card in cards
            ]
        )
        piece_lists.add_lines({card['id']: card['line'] for card in cards})


if __name__ == '__main__':
    main()
