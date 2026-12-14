package javax.microedition.lcdui;

/**
 * Desktop stub of javax.microedition.lcdui.Canvas. The key/game-action
 * constants are the real MIDP 2.0 values. The stub keeps an offscreen
 * BufferedImage so the smoke test can capture exactly what paint() drew.
 */
public abstract class Canvas extends Displayable {

    public static final int UP = 1;
    public static final int DOWN = 6;
    public static final int LEFT = 2;
    public static final int RIGHT = 5;
    public static final int FIRE = 8;
    public static final int GAME_A = 9;
    public static final int GAME_B = 10;
    public static final int GAME_C = 11;
    public static final int GAME_D = 12;

    public static final int KEY_NUM0 = 48;
    public static final int KEY_NUM1 = 49;
    public static final int KEY_NUM2 = 50;
    public static final int KEY_NUM3 = 51;
    public static final int KEY_NUM4 = 52;
    public static final int KEY_NUM5 = 53;
    public static final int KEY_NUM6 = 54;
    public static final int KEY_NUM7 = 55;
    public static final int KEY_NUM8 = 56;
    public static final int KEY_NUM9 = 57;
    public static final int KEY_STAR = 42;
    public static final int KEY_POUND = 35;

    public static final int KEY_UP = -1;
    public static final int KEY_DOWN = -2;
    public static final int KEY_LEFT = -3;
    public static final int KEY_RIGHT = -4;
    public static final int KEY_FIRE = -5;
    public static final int KEY_GAME_A = -6;
    public static final int KEY_GAME_B = -7;
    public static final int KEY_GAME_C = -8;
    public static final int KEY_GAME_D = -9;

    private int width = 240;
    private int height = 320;
    private boolean fullScreen;
    private java.awt.image.BufferedImage stubBuffer;

    protected Canvas() {
    }

    public int getWidth() {
        return width;
    }

    public int getHeight() {
        return height;
    }

    public boolean isFullScreenMode() {
        return fullScreen;
    }

    public void setFullScreenMode(boolean on) {
        fullScreen = on;
    }

    public boolean hasPointerEvents() {
        return true;
    }

    public boolean hasPointerMotionEvents() {
        return true;
    }

    public boolean hasRepeatEvents() {
        return true;
    }

    public void repaint() {
    }

    public void repaint(int x, int y, int w, int h) {
    }

    public void serviceRepaints() {
        if (shown) {
            stubPaint();
        }
    }

    /** Stub-only: resize the fake handset screen. */
    public void stubResize(int w, int h) {
        width = w;
        height = h;
        stubBuffer = null;
    }

    /** Stub-only: next serviceRepaints() paints into this image. */
    public java.awt.image.BufferedImage stubImage() {
        if (stubBuffer == null || stubBuffer.getWidth() != width
            || stubBuffer.getHeight() != height) {
            stubBuffer = new java.awt.image.BufferedImage(
                width, height, java.awt.image.BufferedImage.TYPE_INT_RGB);
        }
        return stubBuffer;
    }

    private void stubPaint() {
        java.awt.image.BufferedImage image = stubImage();
        java.awt.Graphics2D g2 = image.createGraphics();
        try {
            g2.setColor(java.awt.Color.BLACK);
            g2.fillRect(0, 0, width, height);
            paint(new Graphics(g2, width, height));
        } finally {
            g2.dispose();
        }
    }

    protected abstract void paint(Graphics g);

    protected void keyPressed(int keyCode) {
    }

    protected void keyReleased(int keyCode) {
    }

    protected void keyRepeated(int keyCode) {
    }

    protected void pointerPressed(int x, int y) {
    }

    protected void pointerReleased(int x, int y) {
    }

    protected void pointerDragged(int x, int y) {
    }

    protected void showNotify() {
    }

    protected void hideNotify() {
    }

    public int getGameAction(int keyCode) {
        switch (keyCode) {
            case KEY_UP:
            case KEY_NUM2:
                return UP;
            case KEY_DOWN:
            case KEY_NUM8:
                return DOWN;
            case KEY_LEFT:
            case KEY_NUM4:
                return LEFT;
            case KEY_RIGHT:
            case KEY_NUM6:
                return RIGHT;
            case KEY_FIRE:
            case KEY_NUM5:
                return FIRE;
            case KEY_GAME_A:
                return GAME_A;
            case KEY_GAME_B:
                return GAME_B;
            case KEY_GAME_C:
                return GAME_C;
            case KEY_GAME_D:
                return GAME_D;
            default:
                return 0;
        }
    }
}
