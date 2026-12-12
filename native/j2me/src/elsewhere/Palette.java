package elsewhere;

/** The handful of tinted worlds the seed can land on. */
public final class Palette {

    public final String label;
    public final int skyTop;
    public final int skyHorizon;
    public final int fog;
    public final int low;
    public final int mid;
    public final int high;
    public final int accent;
    public final int sun;

    private Palette(String label, int skyTop, int skyHorizon, int fog,
                    int low, int mid, int high, int accent, int sun) {
        this.label = label;
        this.skyTop = skyTop;
        this.skyHorizon = skyHorizon;
        this.fog = fog;
        this.low = low;
        this.mid = mid;
        this.high = high;
        this.accent = accent;
        this.sun = sun;
    }

    public static final Palette[] ALL = new Palette[] {
        new Palette("Dusk", 0x14112B, 0xE0704C, 0xD98B63,
            0x3A3044, 0x6B4D55, 0xC48A6A, 0xFFE27A, 0xFFC46B),
        new Palette("Neon", 0x080A1C, 0x41306B, 0x3B3B66,
            0x1C2A3A, 0x2C5560, 0x7FE0C0, 0x7CF9FF, 0xFF6FC7),
        new Palette("Salt", 0x7FA7C9, 0xF2D8B0, 0xE8D0B8,
            0x9B8B74, 0xD4B98E, 0xF4E7CF, 0xFF8C5A, 0xFFF2C4),
        new Palette("Moss", 0x1C3448, 0xA8CBB0, 0xB7CBB4,
            0x2E4C3A, 0x527F52, 0x9CBF7E, 0xFFE39A, 0xF7F0B8),
        new Palette("Ash", 0x2B2330, 0xB06C55, 0x9A7B70,
            0x3B3438, 0x6C5C57, 0xA89584, 0xFF5D5D, 0xFFB35C),
        new Palette("Glass", 0x0B1A2A, 0x5E8FA6, 0x7FA3B0,
            0x22333E, 0x3F6F78, 0xA8D8D8, 0xFFF07A, 0xD6F7FF)
    };

    public static int mix(int a, int b, int t) {
        if (t <= 0) {
            return a;
        }
        if (t >= 256) {
            return b;
        }
        int r = (((a >> 16) & 255) * (256 - t) + ((b >> 16) & 255) * t) >> 8;
        int g = (((a >> 8) & 255) * (256 - t) + ((b >> 8) & 255) * t) >> 8;
        int bl = ((a & 255) * (256 - t) + (b & 255) * t) >> 8;
        return (r << 16) | (g << 8) | bl;
    }

    public static int shade(int rgb, int scale256) {
        int r = (((rgb >> 16) & 255) * scale256) >> 8;
        int g = (((rgb >> 8) & 255) * scale256) >> 8;
        int b = ((rgb & 255) * scale256) >> 8;
        if (r > 255) {
            r = 255;
        }
        if (g > 255) {
            g = 255;
        }
        if (b > 255) {
            b = 255;
        }
        return (r << 16) | (g << 8) | b;
    }
}
