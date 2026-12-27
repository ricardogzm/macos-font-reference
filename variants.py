"""Test fonts for the height sweep: the same outlines with and without glyph names (post table)."""
from fontTools.ttLib import TTFont


def save_with_post(src: str, dst: str, fmt: float) -> None:
    font = TTFont(src)
    font.getGlyphOrder()          # without stored names, fontTools derives them from cmap
    post = font["post"]
    post.formatType = fmt
    if fmt == 2.0:
        post.extraNames, post.mapping = [], {}
    font.save(dst)


save_with_post("fonts/Geist.ttf", "extra/GeistNoNames.ttf", 3.0)
save_with_post("fonts/Inter.ttf", "extra/InterNoNames.ttf", 3.0)
save_with_post("extra/Roboto.ttf", "extra/RobotoNames.ttf", 2.0)
