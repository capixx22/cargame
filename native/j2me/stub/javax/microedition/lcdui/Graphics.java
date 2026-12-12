package javax.microedition.lcdui;

/**
 * Desktop stub of javax.microedition.lcdui.Graphics, backed by Java2D.
 * Signatures and anchor constants match MIDP 2.0. It exists only so the game
 * can be exercised offscreen and is removed from the shipped JAR by
 * ProGuard's -libraryjars.
 */
public class Graphics {

    public static final int HCENTER = 1;
    public static final int VCENTER = 2;
    public static final int LEFT = 4;
    public static final int RIGHT = 8;
    public static final int TOP = 16;
    public static final int BOTTOM = 32;
    public static final int BASELINE = 64;

    private final java.awt.Graphics2D g;
    private final int width;
    private final int height;
    private Font font;
    private int color = 0x000000;
    private int clipX;
    private int clipY;
    private int clipW;
    private int clipH;

    /** Stub-only constructor. */
    public Graphics(java.awt.Graphics2D g, int width, int height) {
        this.g = g;
        this.width = width;
        this.height = height;
        this.clipW = width;
        this.clipH = height;
        this.font = Font.getDefaultFont();
        g.setFont(font.awtFont());
        g.setColor(new java.awt.Color(0x000000));
        g.setRenderingHint(java.awt.RenderingHints.KEY_ANTIALIASING,
            java.awt.RenderingHints.VALUE_ANTIALIAS_OFF);
    }

    public void setColor(int rgb) {
        color = rgb & 0x00FFFFFF;
        g.setColor(new java.awt.Color(color));
    }

    public int getColor() {
        return color;
    }

    public void setFont(Font f) {
        if (f != null) {
            font = f;
            g.setFont(f.awtFont());
        }
    }

    public Font getFont() {
        return font;
    }

    public void translate(int x, int y) {
        g.translate(x, y);
    }

    public void setClip(int x, int y, int w, int h) {
        int x2 = x + w;
        int y2 = y + h;
        int nx = Math.max(x, 0);
        int ny = Math.max(y, 0);
        int nx2 = Math.min(x2, width);
        int ny2 = Math.min(y2, height);
        clipX = nx;
        clipY = ny;
        clipW = Math.max(0, nx2 - nx);
        clipH = Math.max(0, ny2 - ny);
        g.setClip(clipX, clipY, clipW, clipH);
    }

    public int getClipX() {
        return clipX;
    }

    public int getClipY() {
        return clipY;
    }

    public int getClipWidth() {
        return clipW;
    }

    public int getClipHeight() {
        return clipH;
    }

    private static int min(int a, int b) {
        return a < b ? a : b;
    }

    private static int max(int a, int b) {
        return a > b ? a : b;
    }

    public void fillRect(int x, int y, int w, int h) {
        if (w < 0) {
            x += w;
            w = -w;
        }
        if (h < 0) {
            y += h;
            h = -h;
        }
        if (w == 0 || h == 0) {
            return;
        }
        g.fillRect(x, y, w, h);
    }

    public void drawRect(int x, int y, int w, int h) {
        if (w < 0) {
            x += w;
            w = -w;
        }
        if (h < 0) {
            y += h;
            h = -h;
        }
        g.drawRect(x, y, w, h);
    }

    public void drawLine(int x1, int y1, int x2, int y2) {
        g.drawLine(x1, y1, x2, y2);
    }

    public void fillTriangle(int x1, int y1, int x2, int y2,
                             int x3, int y3) {
        java.awt.Polygon p = new java.awt.Polygon();
        p.addPoint(x1, y1);
        p.addPoint(x2, y2);
        p.addPoint(x3, y3);
        g.fillPolygon(p);
    }

    public void fillArc(int x, int y, int w, int h,
                        int startAngle, int arcAngle) {
        if (w < 0) {
            x += w;
            w = -w;
        }
        if (h < 0) {
            y += h;
            h = -h;
        }
        g.fillArc(x, y, w, h, startAngle, arcAngle);
    }

    public void drawArc(int x, int y, int w, int h,
                        int startAngle, int arcAngle) {
        if (w < 0) {
            x += w;
            w = -w;
        }
        if (h < 0) {
            y += h;
            h = -h;
        }
        g.drawArc(x, y, w, h, startAngle, arcAngle);
    }

    public void drawString(String text, int x, int y, int anchor) {
        if (text == null) {
            return;
        }
        java.awt.FontMetrics fm = g.getFontMetrics(font.awtFont());
        int tx = x;
        int ty = y;

        if ((anchor & RIGHT) != 0) {
            tx = x - fm.stringWidth(text);
        } else if ((anchor & HCENTER) != 0) {
            tx = x - fm.stringWidth(text) / 2;
        }

        if ((anchor & BASELINE) != 0) {
            ty = y;
        } else if ((anchor & BOTTOM) != 0) {
            ty = y - fm.getDescent();
        } else if ((anchor & VCENTER) != 0) {
            ty = y + (fm.getAscent() - fm.getDescent()) / 2;
        } else {
            ty = y + fm.getAscent();
        }

        g.drawString(text, tx, ty);
    }

    public void drawSubstring(String text, int offset, int len,
                              int x, int y, int anchor) {
        drawString(text.substring(offset, offset + len), x, y, anchor);
    }

    public void drawChar(char ch, int x, int y, int anchor) {
        drawString(String.valueOf(ch), x, y, anchor);
    }

    public int getTranslateX() {
        return (int) g.getTransform().getTranslateX();
    }

    public int getTranslateY() {
        return (int) g.getTransform().getTranslateY();
    }

    public int getStrokeStyle() {
        return 0;
    }

    public void setStrokeStyle(int style) {
    }
}
