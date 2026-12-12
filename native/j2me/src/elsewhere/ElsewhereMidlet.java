package elsewhere;

import javax.microedition.lcdui.Display;
import javax.microedition.midlet.MIDlet;
import javax.microedition.midlet.MIDletStateChangeException;

/** MIDlet entry point for the Nokia N73 / S60 3rd Edition build. */
public class ElsewhereMidlet extends MIDlet {

    private GameCanvas game;

    protected void startApp() throws MIDletStateChangeException {
        if (game == null) {
            game = new GameCanvas();
            Display.getDisplay(this).setCurrent(game);
        }
        game.resumeAppLoop();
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
        notifyDestroyed();
    }
}
