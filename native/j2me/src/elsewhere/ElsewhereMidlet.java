package elsewhere;

import javax.microedition.lcdui.Canvas;
import javax.microedition.lcdui.Display;
import javax.microedition.lcdui.Font;
import javax.microedition.lcdui.Graphics;
import javax.microedition.midlet.MIDlet;
import javax.microedition.midlet.MIDletStateChangeException;

/** MIDlet entry point for the Nokia N73 / S60 3rd Edition build. */
public class ElsewhereMidlet extends MIDlet {

    private GameCanvas game;
    private boolean failed;

    protected void startApp() throws MIDletStateChangeException {
        if (failed) {
            return;
        }
        try {
            if (game == null) {
                game = new GameCanvas();
                Display.getDisplay(this).setCurrent(game);
            }
            /* Start painting from here as well as from showNotify(): some S60
               firmware shows the canvas without ever calling it. */
            game.resumeAppLoop();
        } catch (Throwable t) {
            /* A throw here is what makes an S60 handset drop straight back to
               the menu, so put the reason on screen instead. */
            failed = true;
            try {
                Display.getDisplay(this).setCurrent(new ErrorCanvas(t));
            } catch (Throwable ignored) {
            }
        }
    }

    protected void pauseApp() {
        if (game != null) {
            game.pauseAppLoop();
        }
    }

    protected void destroyApp(boolean unconditional)
        throws MIDletStateChangeException {
        if (game != null) {
            game.stopLoop();
        }
    }

    /** Last-resort screen when the game cannot even be constructed. */
    static final class ErrorCanvas extends Canvas {

        private final String text;

        ErrorCanvas(Throwable t) {
            String name = t.getClass().getName();
            int dot = name.lastIndexOf('.');
            if (dot >= 0) {
                name = name.substring(dot + 1);
            }
            String message = t.getMessage();
            text = message == null ? name : name + ": " + message;
        }

        protected void paint(Graphics g) {
            int w = getWidth();
            int h = getHeight();
            g.setColor(0x101014);
            g.fillRect(0, 0, w, h);
            g.setColor(0xF5ECD9);
            Font big = Font.getFont(Font.FACE_PROPORTIONAL, Font.STYLE_BOLD,
                Font.SIZE_MEDIUM);
            g.setFont(big);
            g.drawString("Elsewhere could not start", 6, 8,
                Graphics.LEFT | Graphics.TOP);

            Font small = Font.getFont(Font.FACE_PROPORTIONAL, Font.STYLE_PLAIN,
                Font.SIZE_SMALL);
            g.setFont(small);
            int lineH = small.getHeight() + 2;
            int y = 8 + big.getHeight() + 8;
            String rest = text;
            while (rest.length() > 0 && y < h - lineH) {
                int cut = rest.length();
                while (cut > 1 && small.stringWidth(rest.substring(0, cut)) > w - 12) {
                    cut--;
                }
                int space = rest.lastIndexOf(' ', cut > 0 ? cut - 1 : 0);
                if (space > 0 && cut < rest.length()) {
                    cut = space;
                }
                g.drawString(rest.substring(0, cut).trim(), 6, y,
                    Graphics.LEFT | Graphics.TOP);
                y += lineH;
                rest = rest.substring(cut).trim();
            }
        }
    }
}
