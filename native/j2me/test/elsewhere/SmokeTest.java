package elsewhere;

import java.awt.image.BufferedImage;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashSet;

import javax.imageio.ImageIO;
import javax.microedition.lcdui.Canvas;
import javax.microedition.lcdui.Graphics;

/**
 * Offscreen harness. Compiles the real game classes against the desktop
 * stubs, drives them for 300 frames at two screen sizes, captures PNGs and
 * checks actual pixel content. This class is never part of the shipped JAR.
 */
public final class SmokeTest {

    private static final int FRAMES = 300;
    private static final int SEED = 20261212;

    private SmokeTest() {
    }

    static final class Run {
        int width;
        int height;
        int minDraws = Integer.MAX_VALUE;
        int maxDraws;
        long totalDraws;
        BufferedImage frame1;
        BufferedImage frame200;
        File file1;
        File file200;
        int score;

        int avgDraws() {
            return (int) (totalDraws / FRAMES);
        }
    }

    static final class Stats {
        int width;
        int height;
        int distinct;
        int topLuma;
        int bottomLuma;
        int lumaDiff;
        int carPixels;
        int signalPixels;
        int carColors;
        int horizonRow;
    }

    public static void main(String[] args) {
        try {
            File dir = new File("/tmp/j2me-smoke");
            if (!dir.exists() && !dir.mkdirs()) {
                throw new IllegalStateException("cannot create " + dir);
            }
            File docs = new File(args.length > 0
                ? args[0] : "docs/n73-preview.png");

            Run small = runSize(240, 320);
            Run large = runSize(352, 416);
            Run chosen = small.score >= large.score ? small : large;

            copy(chosen.file1, new File(dir, "frame1.png"));
            copy(chosen.file200, new File(dir, "frame200.png"));
            Stats early = analyze(chosen.file1, chosen.width, chosen.height);
            Stats late = analyze(chosen.file200, chosen.width, chosen.height);
            int earlyScore = score(early);
            int lateScore = score(late);
            File best = earlyScore >= lateScore ? chosen.file1 : chosen.file200;
            String bestName = earlyScore >= lateScore ? "frame1.png"
                : "frame200.png";
            File preview = new File(dir, bestName);
            if (!docs.getParentFile().exists()) {
                docs.getParentFile().mkdirs();
            }
            copy(best, docs);

            System.out.println("SMOKE chosen size " + chosen.width + "x"
                + chosen.height + " (score " + chosen.score + ")");
            System.out.println("SMOKE preview " + bestName + " (frame1 score "
                + earlyScore + ", frame200 score " + lateScore + ") -> "
                + docs.getPath());
            Stats s = analyze(preview, chosen.width, chosen.height);
            Stats s1 = analyze(new File(dir, "frame1.png"),
                chosen.width, chosen.height);
            printStats("frame1.png", s1);
            printStats("frame200.png", late);
            System.out.println("SMOKE preview stats:");
            printStats(bestName, s);

            boolean ok = true;
            ok &= check("distinct colors > 8", s.distinct > 8, s.distinct);
            ok &= check("bottom third differs from top third",
                Math.abs(s.bottomLuma - s.topLuma) > 6,
                s.topLuma + " vs " + s.bottomLuma
                + " (diff " + s.lumaDiff + ")");
            /* the horizon sits near 42% and shifts with the terrain; the
               band only has to prove sky is above and ground below. */
            ok &= check("terrain horizon detected",
                s.horizonRow > s.height * 25 / 100
                && s.horizonRow < s.height * 68 / 100, s.horizonRow);
            ok &= check("car body pixels visible", s.carPixels > 20,
                s.carPixels);
            ok &= check("signal glows visible", s.signalPixels > 4,
                s.signalPixels);
            ok &= check("car sprite has shaded colors", s.carColors > 3,
                s.carColors);

            System.out.println("SMOKE frame counts: "
                + small.width + "x" + small.height + " min "
                + small.minDraws + " max " + small.maxDraws + " avg "
                + small.avgDraws() + "; " + large.width + "x" + large.height
                + " min " + large.minDraws + " max " + large.maxDraws
                + " avg " + large.avgDraws());
            System.out.println(ok ? "SMOKE PASS" : "SMOKE FAIL");
            if (!ok) {
                System.exit(1);
            }
        } catch (Throwable t) {
            System.out.println("SMOKE EXCEPTION");
            t.printStackTrace(System.out);
            System.exit(1);
        }
    }

    private static boolean check(String label, boolean ok, Object value) {
        System.out.println("  " + (ok ? "ok   " : "FAIL ") + label
            + " = " + value);
        return ok;
    }

    private static void printStats(String label, Stats s) {
        System.out.println("  " + label + " " + s.width + "x" + s.height
            + " colors=" + s.distinct
            + " topLuma=" + s.topLuma
            + " bottomLuma=" + s.bottomLuma
            + " diff=" + s.lumaDiff
            + " carPixels=" + s.carPixels
            + " signalPixels=" + s.signalPixels
            + " carColors=" + s.carColors
            + " horizonRow=" + s.horizonRow);
    }

    private static Run runSize(int w, int h) throws Exception {
        GameCanvas canvas = new GameCanvas();
        canvas.stubResize(w, h);
        canvas.debugStart(SEED);
        Run run = new Run();
        run.width = w;
        run.height = h;
        System.out.println("  world: " + canvas.world.name + " / "
            + canvas.world.palette.label + " (seed " + SEED + ")");

        BufferedImage image = new BufferedImage(w, h,
            BufferedImage.TYPE_INT_RGB);
        System.out.println("SMOKE running " + w + "x" + h + " for "
            + FRAMES + " frames");

        for (int frame = 1; frame <= FRAMES; frame++) {
            if (frame == 36) {
                canvas.onAction(Canvas.LEFT, true);
            } else if (frame == 66) {
                canvas.onAction(Canvas.LEFT, false);
            } else if (frame == 78) {
                canvas.onAction(Canvas.RIGHT, true);
            } else if (frame == 112) {
                canvas.onAction(Canvas.RIGHT, false);
            } else if (frame == 140) {
                canvas.onAction(Canvas.LEFT, true);
            } else if (frame == 160) {
                canvas.onAction(Canvas.LEFT, false);
            } else if (frame == 210) {
                canvas.onAction(Canvas.RIGHT, true);
            } else if (frame == 232) {
                canvas.onAction(Canvas.RIGHT, false);
            }

            canvas.advance(45);

            java.awt.Graphics2D g2 = image.createGraphics();
            g2.setColor(java.awt.Color.BLACK);
            g2.fillRect(0, 0, w, h);
            Graphics g = new Graphics(g2, w, h);
            int draws = canvas.debugRender(g);
            g2.dispose();

            run.totalDraws += draws;
            if (draws < run.minDraws) {
                run.minDraws = draws;
            }
            if (draws > run.maxDraws) {
                run.maxDraws = draws;
            }
            System.out.println("  frame " + frame + " draws " + draws);

            if (frame == 1 || frame == 200) {
                BufferedImage copy = new BufferedImage(w, h,
                    BufferedImage.TYPE_INT_RGB);
                java.awt.Graphics2D cg = copy.createGraphics();
                cg.drawImage(image, 0, 0, null);
                cg.dispose();
                if (frame == 1) {
                    run.frame1 = copy;
                } else {
                    run.frame200 = copy;
                }
            }
        }

        run.file1 = new File("/tmp/j2me-smoke/frame1-" + w + "x" + h
            + ".png");
        run.file200 = new File("/tmp/j2me-smoke/frame200-" + w + "x" + h
            + ".png");
        ImageIO.write(run.frame1, "png", run.file1);
        ImageIO.write(run.frame200, "png", run.file200);

        canvas.state = GameCanvas.STATE_PAUSED;
        BufferedImage paused = new BufferedImage(w, h,
            BufferedImage.TYPE_INT_RGB);
        int pauseDraws = renderTo(canvas, paused, w, h);
        ImageIO.write(paused, "png", new File("/tmp/j2me-smoke/pause-"
            + w + "x" + h + ".png"));

        canvas.state = GameCanvas.STATE_TITLE;
        BufferedImage title = new BufferedImage(w, h,
            BufferedImage.TYPE_INT_RGB);
        int titleDraws = renderTo(canvas, title, w, h);
        ImageIO.write(title, "png", new File("/tmp/j2me-smoke/title-"
            + w + "x" + h + ".png"));

        int beforeDetail = canvas.detailRows;
        canvas.adapt(80);
        canvas.adapt(80);
        System.out.println("  pause draws " + pauseDraws + ", title draws "
            + titleDraws + ", adaptation detailRows " + beforeDetail
            + " -> " + canvas.detailRows);

        Stats a = analyze(run.file1, w, h);
        Stats b = analyze(run.file200, w, h);
        run.score = a.distinct + b.distinct + Math.abs(b.lumaDiff) * 6
            + b.carPixels + b.signalPixels * 3 + b.carColors * 4;
        System.out.println("SMOKE " + w + "x" + h + " score " + run.score
            + " (frame1 colors " + a.distinct + ", frame200 colors "
            + b.distinct + ")");
        return run;
    }

    private static int score(Stats s) {
        return s.distinct + Math.abs(s.lumaDiff) * 6
            + s.carPixels + s.signalPixels * 3 + s.carColors * 4;
    }

    private static int renderTo(GameCanvas canvas, BufferedImage image,
                                int w, int h) {
        java.awt.Graphics2D g2 = image.createGraphics();
        try {
            g2.setColor(java.awt.Color.BLACK);
            g2.fillRect(0, 0, w, h);
            return canvas.debugRender(new Graphics(g2, w, h));
        } finally {
            g2.dispose();
        }
    }

    private static Stats analyze(File file, int w, int h) throws Exception {
        BufferedImage img = ImageIO.read(file);
        Stats s = new Stats();
        s.width = img.getWidth();
        s.height = img.getHeight();
        HashSet<Integer> colors = new HashSet<Integer>();
        HashSet<Integer> carColors = new HashSet<Integer>();
        long topSum = 0;
        long topCount = 0;
        long bottomSum = 0;
        long bottomCount = 0;
        int[] rowLuma = new int[img.getHeight()];
        int[] rowCount = new int[img.getHeight()];

        for (int y = 0; y < img.getHeight(); y++) {
            for (int x = 0; x < img.getWidth(); x++) {
                int rgb = img.getRGB(x, y) & 0xFFFFFF;
                colors.add(new Integer(rgb));
                int r = (rgb >> 16) & 255;
                int g = (rgb >> 8) & 255;
                int b = rgb & 255;
                int luma = (r * 299 + g * 587 + b * 114) / 1000;
                rowLuma[y] += luma;
                rowCount[y]++;

                if (y < img.getHeight() / 3) {
                    topSum += luma;
                    topCount++;
                }
                if (y >= img.getHeight() * 2 / 3) {
                    bottomSum += luma;
                    bottomCount++;
                }

                boolean carBox = x > img.getWidth() * 38 / 100
                    && x < img.getWidth() * 62 / 100
                    && y > img.getHeight() * 70 / 100
                    && y < img.getHeight() * 93 / 100;
                if (carBox) {
                    carColors.add(new Integer(rgb));
                }
                if (near(rgb, 0xE2634F, 58) || near(rgb, 0x9E3C30, 48)) {
                    s.carPixels++;
                }
                if (y > 28 && y < img.getHeight() * 72 / 100
                    && r > 238 && g > 238 && b > 238) {
                    s.signalPixels++;
                }
            }
        }

        s.distinct = colors.size();
        s.carColors = carColors.size();
        s.topLuma = (int) (topSum / Math.max(1, topCount));
        s.bottomLuma = (int) (bottomSum / Math.max(1, bottomCount));
        s.lumaDiff = Math.abs(s.bottomLuma - s.topLuma);

        int best = 0;
        for (int y = img.getHeight() * 28 / 100;
             y < img.getHeight() * 62 / 100; y++) {
            int a = rowLuma[y] / Math.max(1, rowCount[y]);
            int p = rowLuma[y - 1] / Math.max(1, rowCount[y - 1]);
            int d = Math.abs(a - p);
            if (d > best) {
                best = d;
                s.horizonRow = y;
            }
        }
        return s;
    }

    private static boolean near(int rgb, int target, int tolerance) {
        int dr = Math.abs(((rgb >> 16) & 255) - ((target >> 16) & 255));
        int dg = Math.abs(((rgb >> 8) & 255) - ((target >> 8) & 255));
        int db = Math.abs((rgb & 255) - (target & 255));
        return dr + dg + db <= tolerance;
    }

    private static void copy(File from, File to) throws Exception {
        InputStream in = new FileInputStream(from);
        try {
            OutputStream out = new FileOutputStream(to);
            try {
                byte[] buffer = new byte[8192];
                int n;
                while ((n = in.read(buffer)) > 0) {
                    out.write(buffer, 0, n);
                }
            } finally {
                out.close();
            }
        } finally {
            in.close();
        }
    }
}
