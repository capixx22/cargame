package javax.microedition.lcdui;

import java.awt.image.BufferedImage;

/**
 * Desktop stub of javax.microedition.lcdui.Font. Metrics come from a real
 * AWT font so text fits on the smoke-test screen exactly as measured by the
 * game. Only the subset used by Elsewhere is implemented.
 */
public class Font {

    public static final int FACE_SYSTEM = 0;
    public static final int FACE_MONOSPACE = 32;
    public static final int FACE_PROPORTIONAL = 64;

    public static final int STYLE_PLAIN = 0;
    public static final int STYLE_BOLD = 1;
    public static final int STYLE_ITALIC = 2;
    public static final int STYLE_UNDERLINED = 4;

    public static final int SIZE_SMALL = 8;
    public static final int SIZE_MEDIUM = 0;
    public static final int SIZE_LARGE = 16;

    private static final BufferedImage PROBE =
        new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB);

    private final java.awt.Font awtFont;
    private final int face;
    private final int style;
    private final int size;

    private Font(java.awt.Font awtFont, int face, int style, int size) {
        this.awtFont = awtFont;
        this.face = face;
        this.style = style;
        this.size = size;
    }

    public static Font getDefaultFont() {
        return getFont(FACE_SYSTEM, STYLE_PLAIN, SIZE_MEDIUM);
    }

    public static Font getFont(int face, int style, int size) {
        int px;
        if (size == SIZE_SMALL) {
            px = 10;
        } else if (size == SIZE_LARGE) {
            px = 18;
        } else {
            px = 13;
        }
        int awtStyle = java.awt.Font.PLAIN;
        if ((style & STYLE_BOLD) != 0) {
            awtStyle |= java.awt.Font.BOLD;
        }
        if ((style & STYLE_ITALIC) != 0) {
            awtStyle |= java.awt.Font.ITALIC;
        }
        String family = (face == FACE_MONOSPACE) ? "Monospaced" : "SansSerif";
        return new Font(new java.awt.Font(family, awtStyle, px),
            face, style, size);
    }

    public int getFace() {
        return face;
    }

    public int getStyle() {
        return style;
    }

    public int getSize() {
        return size;
    }

    public boolean isPlain() {
        return style == STYLE_PLAIN;
    }

    public boolean isBold() {
        return (style & STYLE_BOLD) != 0;
    }

    public boolean isItalic() {
        return (style & STYLE_ITALIC) != 0;
    }

    public boolean isUnderlined() {
        return (style & STYLE_UNDERLINED) != 0;
    }

    private java.awt.FontMetrics metrics() {
        java.awt.Graphics2D g = PROBE.createGraphics();
        try {
            return g.getFontMetrics(awtFont);
        } finally {
            g.dispose();
        }
    }

    public int stringWidth(String text) {
        return metrics().stringWidth(text == null ? "" : text);
    }

    public int charWidth(char ch) {
        return metrics().charWidth(ch);
    }

    public int getHeight() {
        return metrics().getHeight();
    }

    public int getBaselinePosition() {
        return metrics().getAscent();
    }

    java.awt.Font awtFont() {
        return awtFont;
    }
}
