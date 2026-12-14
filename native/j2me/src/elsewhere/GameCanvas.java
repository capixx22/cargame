package elsewhere;

import java.util.Random;

import javax.microedition.lcdui.Canvas;
import javax.microedition.lcdui.Font;
import javax.microedition.lcdui.Graphics;

/**
 * Elsewhere for the Nokia N73 (S60 3rd Edition, MIDP 2.0 / CLDC 1.1).
 *
 * A self-contained open-world driving toy: layered value-noise terrain,
 * free heading, distance fog, hash-placed signals, and a tiny car sprite.
 * Everything is drawn with Graphics primitives, so the JAR carries no
 * images or sounds.
 */
public class GameCanvas extends Canvas implements Runnable {

    static final int STATE_TITLE = 0;
    static final int STATE_DRIVE = 1;
    static final int STATE_PAUSED = 2;

    static final float MAX_SPEED = 42f;
    static final float CAMERA_BACK = 10.5f;
    static final float CAMERA_HEIGHT = 4.6f;
    static final int FRAME_MS = 44;          // about 23 fps
    static final float FAR_SIGNAL = 150f;

    World world;
    int seed;
    int state = STATE_TITLE;

    float carX;
    float carZ;
    float carY;
    float heading;
    float speed;
    float distance;
    float titleHeading;

    boolean leftDown;
    boolean rightDown;
    boolean gasDown;
    boolean brakeDown;

    int signalCount;
    long timeMs;
    long flashUntil;
    String flashText = "";

    int detailRows = 9;
    int cols = 12;
    boolean drewWorld;
    int paintCount;
    long paintMs = 40;
    int heavy;
    int light;
    int slowFrames;
    int fastFrames;

    Font fontSmall;
    Font fontMedium;
    Font fontLarge;

    int drawCount;

    private Thread thread;
    private volatile boolean running;
    private volatile boolean appPaused;
    private volatile boolean visible = true;
    String fatalText;

    private float[] px;
    private float[] py;
    private float[] ph;
    private float[] pwx;
    private float[] pwz;

    private final float[] sigX = new float[World.MAX_SIGNALS];
    private final float[] sigZ = new float[World.MAX_SIGNALS];
    private final float[] sigD = new float[World.MAX_SIGNALS];

    private int driveBtnX;
    private int driveBtnY;
    private int driveBtnW;
    private int driveBtnH;
    private int landBtnX;
    private int landBtnY;
    private int landBtnW;
    private int landBtnH;

    private final Random picker = new Random(System.currentTimeMillis());

    public GameCanvas() {
        /* S60 only honours full screen while the canvas is still off screen;
           asking later, from showNotify(), leaves the canvas painting into a
           zero-sized area on some N73 firmware. */
        try {
            setFullScreenMode(true);
        } catch (Throwable ignored) {
        }
        try {
            fontSmall = Font.getFont(Font.FACE_PROPORTIONAL, Font.STYLE_PLAIN,
                Font.SIZE_SMALL);
            fontMedium = Font.getFont(Font.FACE_PROPORTIONAL, Font.STYLE_BOLD,
                Font.SIZE_MEDIUM);
            fontLarge = Font.getFont(Font.FACE_PROPORTIONAL, Font.STYLE_BOLD,
                Font.SIZE_LARGE);
            newLand(randomSeed());
        } catch (Throwable t) {
            setFatal(t);
        }
    }

    private int randomSeed() {
        int s = picker.nextInt() & 0x3FFFFFFF;
        return s == 0 ? 1 : s;
    }

    // ---------------------------------------------------------------- life

    /**
     * Nothing but bookkeeping here: S60 runs showNotify on its UI thread and
     * blocking it with a repaint or a size change is what made the screen stay
     * blank. The loop is started from the MIDlet as well, so painting does not
     * depend on this callback arriving at all.
     */
    protected void showNotify() {
        visible = true;
        startLoop();
    }

    protected void hideNotify() {
        visible = false;
    }

    public void startLoop() {
        if (thread == null) {
            running = true;
            thread = new Thread(this);
            thread.start();
        }
    }

    public void stopLoop() {
        running = false;
        thread = null;
    }

    public void pauseAppLoop() {
        appPaused = true;
        if (state == STATE_DRIVE) {
            state = STATE_PAUSED;
        }
    }

    public void resumeAppLoop() {
        appPaused = false;
        startLoop();
    }

    public void run() {
        long last = System.currentTimeMillis();
        while (running) {
            try {
                if (appPaused || !visible) {
                    sleepFor(120);
                    last = System.currentTimeMillis();
                    continue;
                }
                long started = System.currentTimeMillis();
                long dt = started - last;
                if (dt < 8) {
                    dt = 8;
                }
                if (dt > 120) {
                    dt = 120;
                }
                last = started;

                advance(dt);
                /* repaint() only: serviceRepaints() from the game thread
                   deadlocks the S60 full-screen canvas. */
                repaint();

                long work = System.currentTimeMillis() - started;
                adapt(work);
                long rest = FRAME_MS - work;
                if (rest > 0) {
                    sleepFor(rest);
                } else {
                    sleepFor(1);
                }
            } catch (Throwable t) {
                setFatal(t);
                sleepFor(250);
            }
        }
    }

    void setFatal(Throwable t) {
        if (fatalText != null) {
            return;
        }
        String name = t.getClass().getName();
        int dot = name.lastIndexOf('.');
        if (dot >= 0) {
            name = name.substring(dot + 1);
        }
        String message = t.getMessage();
        fatalText = message == null ? name : name + ": " + message;
        try {
            repaint();
        } catch (Throwable ignored) {
        }
    }

    private void sleepFor(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
    }

    void adapt(long frameMs) {
        if (frameMs > 62) {
            fastFrames = 0;
            slowFrames++;
            if (slowFrames >= 2 && detailRows > 7) {
                detailRows--;
                slowFrames = 0;
            }
        } else if (frameMs < 29) {
            slowFrames = 0;
            fastFrames++;
            if (fastFrames >= 24 && detailRows < 15) {
                detailRows++;
                fastFrames = 0;
            }
        } else {
            slowFrames = 0;
            fastFrames = 0;
        }
    }

    // -------------------------------------------------------------- world

    void newLand(int newSeed) {
        seed = newSeed;
        world = new World(seed);
        carX = 0f;
        carZ = 0f;
        heading = 0f;
        speed = 0f;
        distance = 0f;
        carY = world.height(carX, carZ);
        signalCount = 0;
        flashUntil = 0;
        flashText = "";
        leftDown = false;
        rightDown = false;
        gasDown = false;
        brakeDown = false;
        titleHeading = 0f;
        detailRows = 12;
        slowFrames = 0;
        fastFrames = 0;
        state = STATE_TITLE;
    }

    void startDrive() {
        state = STATE_DRIVE;
        gasDown = true;
        if (speed < 4f) {
            speed = 4f;
        }
        carY = world.height(carX, carZ);
    }

    void pauseDrive() {
        state = STATE_PAUSED;
        leftDown = false;
        rightDown = false;
        gasDown = false;
        brakeDown = false;
    }

    void resumeDrive() {
        state = STATE_DRIVE;
        gasDown = true;
        carY = world.height(carX, carZ);
    }

    // --------------------------------------------------------------- input

    protected void keyPressed(int keyCode) {
        if (keyCode == KEY_NUM1 || keyCode == KEY_STAR) {
            if (state != STATE_DRIVE) {
                newLand(randomSeed());
            }
            return;
        }
        int action = getGameAction(keyCode);
        if (action != 0) {
            onAction(action, true);
        }
    }

    protected void keyReleased(int keyCode) {
        int action = getGameAction(keyCode);
        if (action != 0) {
            onAction(action, false);
        }
    }

    void onAction(int action, boolean down) {
        if (state == STATE_TITLE) {
            if (action == FIRE || action == UP || action == DOWN
                || action == LEFT || action == RIGHT) {
                startDrive();
                applyAction(action, down);
            }
            return;
        }
        if (state == STATE_PAUSED) {
            if (action == FIRE && down) {
                resumeDrive();
            } else if (action == UP || action == DOWN
                || action == LEFT || action == RIGHT) {
                resumeDrive();
                applyAction(action, down);
            }
            return;
        }
        if (action == FIRE) {
            if (down) {
                pauseDrive();
            }
            return;
        }
        applyAction(action, down);
    }

    private void applyAction(int action, boolean down) {
        if (action == LEFT) {
            leftDown = down;
        } else if (action == RIGHT) {
            rightDown = down;
        } else if (action == UP) {
            gasDown = down;
        } else if (action == DOWN) {
            brakeDown = down;
        }
    }

    protected void pointerPressed(int x, int y) {
        if (state == STATE_TITLE) {
            if (inside(x, y, landBtnX, landBtnY, landBtnW, landBtnH)) {
                newLand(randomSeed());
            } else {
                startDrive();
            }
        } else if (state == STATE_PAUSED) {
            if (inside(x, y, landBtnX, landBtnY, landBtnW, landBtnH)) {
                newLand(randomSeed());
            } else {
                resumeDrive();
            }
        }
    }

    private static boolean inside(int x, int y, int rx, int ry,
                                  int rw, int rh) {
        return x >= rx && y >= ry && x < rx + rw && y < ry + rh;
    }

    // ------------------------------------------------------------ simulate

    void advance(long dtMs) {
        timeMs += dtMs;
        float dt = dtMs / 1000f;
        if (dt < 0.008f) {
            dt = 0.008f;
        }
        if (dt > 0.12f) {
            dt = 0.12f;
        }

        if (state == STATE_TITLE) {
            titleHeading += dt * 0.13f;
            carY = world.height(carX, carZ);
            return;
        }
        if (state != STATE_DRIVE) {
            return;
        }

        int steer = (rightDown ? 1 : 0) - (leftDown ? 1 : 0);
        float grip = 0.18f + 0.82f * Math.min(1f, speed / MAX_SPEED);
        heading += steer * 1.85f * grip * dt;

        if (gasDown) {
            float accel = speed < 16f ? 18f : 12f;
            speed += accel * dt;
        }
        if (brakeDown) {
            speed -= 25f * dt;
            if (speed < 0f) {
                speed = 0f;
            }
        }
        if (!gasDown && !brakeDown) {
            speed -= (2.4f + speed * 0.025f) * dt;
        }
        if (speed > MAX_SPEED) {
            speed = MAX_SPEED;
        }
        if (speed < 0f) {
            speed = 0f;
        }

        if (speed > 0.01f) {
            float sinH = sin(heading);
            float cosH = cos(heading);
            carX += sinH * speed * dt;
            carZ += cosH * speed * dt;
            distance += speed * dt;
        }
        carY = world.height(carX, carZ);

        int found = world.collect(carX, carZ);
        if (found > 0) {
            signalCount += found;
            flashUntil = timeMs + 1300;
            flashText = found == 1 ? "SIGNAL +1" : "SIGNALS +" + found;
        }
    }

    static float sin(float v) {
        return (float) Math.sin(v);
    }

    static float cos(float v) {
        return (float) Math.cos(v);
    }

    static float clamp(float v, float lo, float hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    static int clampInt(int v, int lo, int hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    static int hash2(int x, int y, int salt) {
        int h = x * 0x1F1F1F1F + y * 0x27D4EB2D + salt * 0x165667B1;
        h ^= h >>> 15;
        h *= 0x2545F491;
        h ^= h >>> 13;
        return h & 0x7FFFFFFF;
    }

    static float rand01(int x, int y, int salt) {
        return (hash2(x, y, salt) & 0xFFFFFF) / 16777215f;
    }

    // --------------------------------------------------------------- paint

    /** Cheap first frame: fillRect + drawString only, so a handset shows
     *  something within milliseconds while the land is being prepared. */
    private void paintSplash(Graphics g) {
        int w = getWidth();
        int h = getHeight();
        g.setColor(0x101014);
        g.fillRect(0, 0, w, h);
        g.setColor(0xF5ECD9);
        g.setFont(fontLarge != null ? fontLarge : Font.getDefaultFont());
        g.drawString("Elsewhere", w / 2, h / 2 - 14,
            Graphics.HCENTER | Graphics.BASELINE);
        g.setColor(0x9A9088);
        g.setFont(fontSmall != null ? fontSmall : Font.getDefaultFont());
        g.drawString("Starting", w / 2, h / 2 + 8,
            Graphics.HCENTER | Graphics.TOP);
        g.drawString(w + "x" + h, w / 2, h - 12,
            Graphics.HCENTER | Graphics.BOTTOM);
    }

    protected void paint(Graphics g) {
        long started = System.currentTimeMillis();
        try {
            if (fatalText != null) {
                paintFatal(g);
            } else if (paintCount++ == 0) {
                /* exactly one cheap frame, then real ones: the world render was
                   previously gated on a flag only it could set, so the splash
                   never gave way to the game. */
                paintSplash(g);
            } else {
                paintFrame(g);
            }
        } catch (Throwable t) {
            /* never let one bad frame blank the screen on a real handset */
            try {
                g.setColor(0x101014);
                g.fillRect(0, 0, getWidth(), getHeight());
                g.setColor(0xF5ECD9);
                g.drawString("Elsewhere", 6, 6, Graphics.LEFT | Graphics.TOP);
                g.drawString(shortReason(t), 6, 24, Graphics.LEFT | Graphics.TOP);
            } catch (Throwable ignored) {
            }
        }
        paintMs = System.currentTimeMillis() - started;
        if (drewWorld) {
            adaptPaint(paintMs);
        }
    }

    /**
     * Detail follows how long a frame takes to draw, which is the only number a
     * slow handset cares about. A 220 MHz N73 needs far fewer triangles than
     * the desktop emulator that the scene was tuned on.
     */
    void adaptPaint(long ms) {
        if (ms > 200) {
            heavy++;
            light = 0;
            if (heavy >= 2) {
                heavy = 0;
                if (detailRows > 6) {
                    detailRows--;
                } else if (cols > 9) {
                    cols--;
                }
            }
        } else if (ms < 60) {
            light++;
            heavy = 0;
            if (light >= 6) {
                light = 0;
                if (cols < 16) {
                    cols++;
                } else if (detailRows < 13) {
                    detailRows++;
                }
            }
        } else {
            heavy = 0;
            light = 0;
        }
    }

    private static String shortReason(Throwable t) {
        String name = t.getClass().getName();
        int dot = name.lastIndexOf('.');
        if (dot >= 0) {
            name = name.substring(dot + 1);
        }
        String message = t.getMessage();
        return message == null ? name : name + ": " + message;
    }

    /** Plain-text error screen: fillRect + drawString only, so it cannot fail. */
    private void paintFatal(Graphics g) {
        int w = getWidth();
        int h = getHeight();
        g.setColor(0x101014);
        g.fillRect(0, 0, w, h);
        g.setColor(0xF5ECD9);
        g.setFont(fontMedium != null ? fontMedium : Font.getDefaultFont());
        g.drawString("Elsewhere could not start", 6, 8, Graphics.LEFT | Graphics.TOP);

        String text = fatalText;
        int line = g.getFont().getHeight() + 4;
        int y = 8 + line + 4;
        g.setFont(fontSmall != null ? fontSmall : Font.getDefaultFont());
        int lineH = g.getFont().getHeight() + 2;
        while (text != null && text.length() > 0 && y < h - lineH) {
            int cut = text.length();
            while (cut > 1 && g.getFont().stringWidth(text.substring(0, cut)) > w - 12) {
                cut--;
            }
            int space = text.lastIndexOf(' ', cut > 0 ? cut - 1 : 0);
            if (space > 0 && cut < text.length()) {
                cut = space;
            }
            String part = text.substring(0, cut).trim();
            g.drawString(part, 6, y, Graphics.LEFT | Graphics.TOP);
            y += lineH;
            text = text.substring(Math.min(cut, text.length())).trim();
        }
        g.setColor(0x9A9088);
        g.drawString("Please send this screen to the developer.", 6, h - lineH,
            Graphics.LEFT | Graphics.BOTTOM);
    }

    private void paintFrame(Graphics g) {
        render(g);
    }

    void render(Graphics g) {
        drawCount = 0;
        drewWorld = true;
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) {
            return;
        }
        if (state == STATE_TITLE) {
            drawWorld(g, false);
            drawTitle(g, w, h);
        } else {
            drawWorld(g, true);
            drawHud(g, w, h);
            if (state == STATE_PAUSED) {
                drawPaused(g, w, h);
            }
        }
    }

    int debugRender(Graphics g) {
        render(g);
        return drawCount;
    }

    void debugStart(int debugSeed) {
        newLand(debugSeed);
        startDrive();
        speed = 0f;
    }

    // ------------------------------------------------------------ drawing

    private void drawWorld(Graphics g, boolean withCar) {
        int w = getWidth();
        int h = getHeight();
        Palette p = world.palette;
        int horizon = (int) (h * 0.42f);

        float viewHeading = state == STATE_TITLE ? titleHeading : heading;
        float sinH = sin(viewHeading);
        float cosH = cos(viewHeading);
        float camX = carX - sinH * CAMERA_BACK;
        float camZ = carZ - cosH * CAMERA_BACK;
        float camY = carY + CAMERA_HEIGHT;
        float focal = w * 1.22f;

        drawSky(g, w, h, horizon, p, sinH, cosH);

        int useCols = cols;
        if (w >= 320 && useCols > 16) {
            useCols = 16;
        }
        int rows = detailRows;
        int verts = (rows + 1) * (useCols + 1);
        if (px == null || px.length < verts) {
            int size = (15 + 1) * (18 + 1) + 8;
            px = new float[size];
            py = new float[size];
            ph = new float[size];
            pwx = new float[size];
            pwz = new float[size];
        }

        float near = 2.4f;
        float step = 5.8f;
        float widthMul = 1.55f;
        for (int r = 0; r <= rows; r++) {
            float d = near + r * step;
            float halfW = d * w / focal * 0.5f * widthMul;
            int row = r * (useCols + 1);
            for (int c = 0; c <= useCols; c++) {
                float lat = -halfW + (2f * halfW) * c / useCols;
                float wx = camX + sinH * d + cosH * lat;
                float wz = camZ + cosH * d - sinH * lat;
                float wh = world.height(wx, wz);
                int at = row + c;
                pwx[at] = wx;
                pwz[at] = wz;
                ph[at] = wh;
                px[at] = w * 0.5f + lat * focal / d;
                py[at] = horizon + (camY - wh) * focal / d;
            }
        }

        g.setClip(0, 0, w, h);
        for (int r = rows - 1; r >= 0; r--) {
            float d0 = near + r * step;
            float dAvg = d0 + step * 0.5f;
            int rowA = r * (useCols + 1);
            int rowB = rowA + useCols + 1;
            for (int c = 0; c < useCols; c++) {
                int a = rowA + c;
                int b = a + 1;
                int d = rowB + c;
                int e = d + 1;

                int x0 = (int) px[a];
                int y0 = (int) py[a];
                int x1 = (int) px[b];
                int y1 = (int) py[b];
                int x2 = (int) px[e];
                int y2 = (int) py[e];
                int x3 = (int) px[d];
                int y3 = (int) py[d];

                if ((x0 < -220 && x1 < -220 && x2 < -220 && x3 < -220)
                    || (x0 > w + 220 && x1 > w + 220
                        && x2 > w + 220 && x3 > w + 220)) {
                    continue;
                }
                if (y0 > h + 60 && y1 > h + 60
                    && y2 > h + 60 && y3 > h + 60) {
                    continue;
                }
                if (y0 < -60 && y1 < -60 && y2 < -60 && y3 < -60) {
                    continue;
                }

                float avgH = (ph[a] + ph[b] + ph[d] + ph[e]) * 0.25f;
                float span = Math.abs(pwx[b] - pwx[a])
                    + Math.abs(pwz[b] - pwz[a]);
                if (span < 0.4f) {
                    span = 0.4f;
                }
                float slopeL = ((ph[b] + ph[e]) - (ph[a] + ph[d]))
                    * 0.5f / span;
                float slopeF = ((ph[d] + ph[e]) - (ph[a] + ph[b]))
                    * 0.5f / step;
                int color = terrainColor(avgH, slopeL, slopeF, dAvg,
                    (pwx[a] + pwx[e]) * 0.5f, (pwz[a] + pwz[e]) * 0.5f);
                g.setColor(color);
                g.fillTriangle(x0, y0, x1, y1, x3, y3);
                g.setColor(Palette.shade(color, 240));
                g.fillTriangle(x1, y1, x2, y2, x3, y3);
                drawCount += 2;
            }
        }

        drawSignals(g, w, h, horizon, camX, camZ, camY, focal, sinH, cosH);
        if (withCar) {
            drawCar(g, w, horizon, focal);
        }
    }

    private void drawSky(Graphics g, int w, int h, int horizon, Palette p,
                         float sinH, float cosH) {
        int bands = 18;
        for (int i = 0; i < bands; i++) {
            float t = (i + 0.55f) / bands;
            int color = Palette.mix(p.skyTop, p.skyHorizon,
                (int) (t * t * 255f));
            int y0 = horizon * i / bands;
            int y1 = horizon * (i + 1) / bands;
            g.setColor(color);
            g.fillRect(0, y0, w, y1 - y0 + 1);
            drawCount++;
        }

        int luma = ((p.skyTop >> 16) & 255) + ((p.skyTop >> 8) & 255)
            + (p.skyTop & 255);
        if (luma < 210) {
            g.setColor(0xE6E6F0);
            for (int i = 0; i < 26; i++) {
                int sx = (int) (rand01(i, seed, 5) * w);
                int sy = (int) (rand01(i, seed, 9) * horizon * 0.78f);
                g.fillRect(sx, sy, 1, 1);
                drawCount++;
            }
        }

        int sunX = w * 73 / 100;
        int sunY = horizon - h * 11 / 100;
        int r = Math.max(8, w / 15);
        g.setColor(Palette.mix(p.sun, p.skyHorizon, 205));
        g.fillArc(sunX - r * 2, sunY - r * 2, r * 4, r * 4, 0, 360);
        g.setColor(Palette.mix(p.sun, p.skyHorizon, 130));
        g.fillArc(sunX - r * 3 / 2, sunY - r * 3 / 2,
            r * 3, r * 3, 0, 360);
        g.setColor(p.sun);
        g.fillArc(sunX - r, sunY - r, r * 2, r * 2, 0, 360);
        drawCount += 3;

        g.setColor(p.fog);
        g.fillRect(0, horizon, w, h - horizon);
        g.setColor(Palette.mix(p.fog, p.skyHorizon, 96));
        g.fillRect(0, horizon - 1, w, 2);
        drawCount += 2;
    }

    private int terrainColor(float avgH, float slopeL, float slopeF,
                             float dist, float wx, float wz) {
        Palette p = world.palette;
        float hn = clamp((avgH + 24f) / 48f, 0f, 1f);
        int base;
        if (hn < 0.5f) {
            base = Palette.mix(p.low, p.mid, (int) (hn * 510f));
        } else {
            base = Palette.mix(p.mid, p.high, (int) ((hn - 0.5f) * 510f));
        }

        float light = 0.88f - clamp(Math.abs(slopeL) * 0.11f
            + Math.abs(slopeF) * 0.07f, 0f, 0.40f);
        light += clamp(slopeF * 0.06f, -0.12f, 0.16f);
        int scale = (int) (light * 252f);
        scale += (hash2((int) Math.floor(wx / 8f),
            (int) Math.floor(wz / 8f), seed + 5) & 15) - 7;
        base = Palette.shade(base, clampInt(scale, 0, 255));

        float fog = clamp((dist - 18f) / 72f, 0f, 1f);
        fog = fog * fog * 0.95f;
        return Palette.mix(base, p.fog, (int) (fog * 256f));
    }

    private void drawSignals(Graphics g, int w, int h, int horizon,
                             float camX, float camZ, float camY, float focal,
                             float sinH, float cosH) {
        int count = world.gatherSignals(carX, carZ, sinH, cosH, FAR_SIGNAL,
            sigX, sigZ, sigD);
        Palette p = world.palette;
        for (int i = count - 1; i >= 0; i--) {
            float d = sigD[i];
            float scale = focal / d;
            float dx = sigX[i] - camX;
            float dz = sigZ[i] - camZ;
            float sx = w * 0.5f + (dx * cosH - dz * sinH) * scale;
            float wh = world.height(sigX[i], sigZ[i]) + 2.1f;
            float sy = horizon + (camY - wh) * scale;
            if (sx < -30 || sx > w + 30 || sy < horizon - 60
                || sy > h + 30) {
                continue;
            }

            int rad = clampInt((int) (scale * 0.85f), 3, 7);
            if (((timeMs / 260) + i) % 2 == 0) {
                rad++;
            }
            int x = (int) sx;
            int y = (int) sy;

            g.setColor(Palette.mix(p.accent, p.fog, 150));
            drawDiamond(g, x, y, rad * 3);
            g.setColor(p.accent);
            drawDiamond(g, x, y, rad * 2);
            g.setColor(0xFFFFFF);
            drawDiamond(g, x, y, Math.max(1, rad / 2));
        }
    }

    private void drawDiamond(Graphics g, int x, int y, int r) {
        g.fillTriangle(x, y - r, x - r, y, x + r, y);
        g.fillTriangle(x, y + r, x - r, y, x + r, y);
        drawCount += 2;
    }

    private void drawCar(Graphics g, int w, int horizon, float focal) {
        float scale = focal / CAMERA_BACK;
        int cw = clampInt((int) (scale * 1.75f), 30, w / 5);
        int ch = cw * 62 / 100;
        int cx = w / 2;
        int ground = (int) (horizon + CAMERA_HEIGHT * scale);
        int lean = (rightDown ? 2 : 0) - (leftDown ? 2 : 0);
        int topShift = 0;

        g.setColor(0x2A241F);
        drawDiamond(g, cx, ground + ch / 8, cw * 6 / 10);

        int wheelY = ground - ch * 12 / 100;
        int wheelW = Math.max(4, cw * 15 / 100);
        int wheelH = Math.max(6, ch * 26 / 100);
        g.setColor(0x13161A);
        g.fillRect(cx - cw * 43 / 100, wheelY, wheelW, wheelH);
        g.fillRect(cx + cw * 43 / 100 - wheelW, wheelY, wheelW, wheelH);
        drawCount += 2;

        int bodyTop = ground - ch * 58 / 100;
        int bodyBottom = ground - ch * 14 / 100;
        int half = cw / 2;
        int topHalf = cw * 42 / 100;

        g.setColor(0x9E3C30);
        fillQuad(g, cx - half, bodyBottom, cx - topHalf + lean, bodyTop,
            cx, bodyTop + 2, cx, bodyBottom);
        fillQuad(g, cx + half, bodyBottom, cx + topHalf + lean, bodyTop,
            cx, bodyTop + 2, cx, bodyBottom);

        g.setColor(0xE2634F);
        fillQuad(g, cx - topHalf + lean, bodyTop + 2,
            cx + topHalf + lean, bodyTop + 2,
            cx + topHalf - 1, bodyBottom, cx - topHalf + 1, bodyBottom);

        int roofBottom = bodyTop + 1;
        int roofTop = bodyTop - ch * 28 / 100;
        int roofHalf = cw * 27 / 100;
        g.setColor(0x252B33);
        fillQuad(g, cx - topHalf + lean + 2, roofBottom,
            cx + topHalf + lean - 2, roofBottom,
            cx + roofHalf + lean + topShift, roofTop,
            cx - roofHalf + lean + topShift, roofTop);

        g.setColor(0x88B8C7);
        fillQuad(g, cx - topHalf + lean + 4, roofBottom - 1,
            cx + topHalf + lean - 4, roofBottom - 1,
            cx + roofHalf + lean - 2, roofTop + 3,
            cx - roofHalf + lean + 2, roofTop + 3);

        g.setColor(0xD8D0BE);
        g.fillRect(cx - cw * 13 / 100, roofTop + 2, cw * 26 / 100, 2);
        drawCount++;

        int tailW = Math.max(3, cw * 10 / 100);
        int tailH = Math.max(2, ch * 11 / 100);
        g.setColor(brakeDown ? 0xFF5B45 : 0xB8332B);
        g.fillRect(cx - cw * 37 / 100, bodyBottom - tailH - 2,
            tailW, tailH);
        g.fillRect(cx + cw * 37 / 100 - tailW, bodyBottom - tailH - 2,
            tailW, tailH);
        drawCount += 2;

        g.setColor(0xF2C46B);
        g.fillRect(cx - cw * 8 / 100, bodyBottom - ch * 10 / 100,
            cw * 16 / 100, Math.max(2, ch * 6 / 100));
        drawCount++;

        g.setColor(0x1A1D21);
        g.fillRect(cx - topHalf + 1, bodyBottom, cw * 84 / 100,
            Math.max(2, ch * 5 / 100));
        drawCount++;
    }

    private void fillQuad(Graphics g, int x0, int y0, int x1, int y1,
                          int x2, int y2, int x3, int y3) {
        g.fillTriangle(x0, y0, x1, y1, x2, y2);
        g.fillTriangle(x0, y0, x2, y2, x3, y3);
        drawCount += 2;
    }

    // ------------------------------------------------------------ screens

    private void drawTitle(Graphics g, int w, int h) {
        Palette p = world.palette;
        int topBand = (int) (h * 0.335f);
        int bottomBand = (int) (h * 0.855f);
        stipple(g, 0, 0, w, topBand, 0x08080F);
        stipple(g, 0, bottomBand, w, h - bottomBand, 0x08080F);

        Font titleFont = fit("ELSEWHERE", fontLarge, fontMedium, w - 24);
        text(g, "ELSEWHERE", w / 2, (int) (h * 0.095f),
            Graphics.TOP | Graphics.HCENTER, titleFont, 0xF4EEDC);

        Font sub = fit("N73 EDITION  -  " + p.label.toUpperCase(),
            fontSmall, fontSmall, w - 20);
        text(g, "N73 EDITION  -  " + p.label.toUpperCase(),
            w / 2, (int) (h * 0.095f) + titleFont.getHeight() + 3,
            Graphics.TOP | Graphics.HCENTER, sub, p.accent);

        Font nameFont = fit(world.name, fontLarge, fontMedium, w - 30);
        text(g, world.name, w / 2, (int) (h * 0.285f),
            Graphics.TOP | Graphics.HCENTER, nameFont, 0xFFFFFF);

        layoutTitle(w, h);
        g.setColor(0x141520);
        g.fillRect(driveBtnX, driveBtnY, driveBtnW, driveBtnH);
        g.setColor(p.accent);
        g.drawRect(driveBtnX, driveBtnY, driveBtnW, driveBtnH);
        g.drawRect(driveBtnX + 1, driveBtnY + 1,
            driveBtnW - 2, driveBtnH - 2);
        drawCount += 3;
        Font bt = fit("TAP TO DRIVE", fontMedium, fontSmall, driveBtnW - 16);
        text(g, "TAP TO DRIVE", driveBtnX + driveBtnW / 2,
            driveBtnY + driveBtnH / 2,
            Graphics.VCENTER | Graphics.HCENTER, bt, p.accent);

        g.setColor(0x141520);
        g.fillRect(landBtnX, landBtnY, landBtnW, landBtnH);
        g.setColor(Palette.mix(p.accent, p.fog, 90));
        g.drawRect(landBtnX, landBtnY, landBtnW, landBtnH);
        drawCount += 2;
        Font lf = fit("NEW LAND", fontSmall, fontSmall, landBtnW - 10);
        text(g, "NEW LAND", landBtnX + landBtnW / 2,
            landBtnY + landBtnH / 2,
            Graphics.VCENTER | Graphics.HCENTER, lf, 0xE8E2D4);

        Font hint = fit("4/6 STEER   2 GAS   8 BRAKE", fontSmall,
            fontSmall, w - 12);
        text(g, "4/6 STEER   2 GAS   8 BRAKE", w / 2, h - 34,
            Graphics.TOP | Graphics.HCENTER, hint, 0xCFC8BA);
        text(g, "5 PAUSE   1 NEW LAND", w / 2, h - 19,
            Graphics.TOP | Graphics.HCENTER, fontSmall, 0x9C968A);
    }

    private void layoutTitle(int w, int h) {
        driveBtnW = Math.min(w - 52, 176);
        driveBtnH = Math.max(28, h * 9 / 100);
        driveBtnX = (w - driveBtnW) / 2;
        driveBtnY = (int) (h * 0.60f);

        landBtnW = Math.min(w - 96, 124);
        landBtnH = Math.max(22, h * 7 / 100);
        landBtnX = (w - landBtnW) / 2;
        landBtnY = driveBtnY + driveBtnH + 9;
    }

    private void drawPaused(Graphics g, int w, int h) {
        Palette p = world.palette;
        stipple(g, 0, 0, w, h, 0x06060A);

        int pw = Math.min(w - 28, 208);
        int ph = Math.min(h - 70, 158);
        int x = (w - pw) / 2;
        int y = (h - ph) / 2;

        g.setColor(0x12131C);
        g.fillRect(x, y, pw, ph);
        g.setColor(p.accent);
        g.drawRect(x, y, pw, ph);
        g.drawRect(x + 1, y + 1, pw - 2, ph - 2);
        drawCount += 3;

        text(g, "PAUSED", x + pw / 2, y + 16,
            Graphics.TOP | Graphics.HCENTER, fontLarge, 0xF4EEDC);
        g.setColor(Palette.mix(p.accent, p.fog, 80));
        g.fillRect(x + 22, y + 46, pw - 44, 1);
        drawCount++;

        text(g, "5  RESUME", x + pw / 2, y + 58,
            Graphics.TOP | Graphics.HCENTER, fontMedium, p.accent);
        text(g, "4/6 STEER   2 GAS   8 BRAKE", x + pw / 2, y + 79,
            Graphics.TOP | Graphics.HCENTER, fontSmall, 0xB9B3A6);

        landBtnW = Math.min(pw - 60, 128);
        landBtnH = Math.max(22, h * 7 / 100);
        landBtnX = x + (pw - landBtnW) / 2;
        landBtnY = y + 98;
        g.setColor(0x1A1B26);
        g.fillRect(landBtnX, landBtnY, landBtnW, landBtnH);
        g.setColor(Palette.mix(p.accent, p.fog, 90));
        g.drawRect(landBtnX, landBtnY, landBtnW, landBtnH);
        drawCount += 2;
        text(g, "1  NEW LAND", landBtnX + landBtnW / 2,
            landBtnY + landBtnH / 2,
            Graphics.VCENTER | Graphics.HCENTER, fontSmall, 0xE8E2D4);

        text(g, "TAP TO RESUME", x + pw / 2, y + ph - 18,
            Graphics.TOP | Graphics.HCENTER, fontSmall, 0x9C968A);
    }

    private void drawHud(Graphics g, int w, int h) {
        Palette p = world.palette;
        stipple(g, 0, 0, w, 24, 0x07070C);

        text(g, formatDistance(), 7, 5,
            Graphics.TOP | Graphics.LEFT, fontMedium, 0xF4EEDC);
        text(g, "SIG " + signalCount, w - 7, 5,
            Graphics.TOP | Graphics.RIGHT, fontMedium, p.accent);

        String speedText = ((int) (speed * 3.6f)) + " KM/H";
        text(g, speedText, 7, h - 5,
            Graphics.BOTTOM | Graphics.LEFT, fontSmall, 0xD7D0C2);
        if (state == STATE_DRIVE) {
            text(g, "5 PAUSE", w - 7, h - 5,
                Graphics.BOTTOM | Graphics.RIGHT, fontSmall, 0x9C968A);
        }

        if (timeMs < flashUntil) {
            text(g, flashText, w / 2, (int) (h * 0.25f),
                Graphics.TOP | Graphics.HCENTER, fontMedium, p.accent);
        }
    }

    private String formatDistance() {
        int hundredths = (int) (distance / 10f);
        if (hundredths < 100) {
            return "0." + pad2(hundredths) + " KM";
        }
        return (hundredths / 100) + "." + pad2(hundredths % 100) + " KM";
    }

    private static String pad2(int v) {
        return v < 10 ? "0" + v : "" + v;
    }

    private Font fit(String label, Font preferred, Font fallback, int maxW) {
        if (preferred.stringWidth(label) <= maxW) {
            return preferred;
        }
        return fallback;
    }

    private void text(Graphics g, String label, int x, int y, int anchor,
                      Font font, int color) {
        g.setFont(font);
        int shadow = font == fontLarge ? 2 : 1;
        g.setColor(0x0B0B12);
        g.drawString(label, x + shadow, y + shadow, anchor);
        g.setColor(color);
        g.drawString(label, x, y, anchor);
        drawCount += 2;
    }

    private void stipple(Graphics g, int x, int y, int w, int h, int color) {
        g.setColor(color);
        for (int yy = y; yy < y + h; yy += 2) {
            g.fillRect(x, yy, w, 1);
            drawCount++;
        }
    }
}
