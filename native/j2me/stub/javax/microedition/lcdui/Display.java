package javax.microedition.lcdui;

import javax.microedition.midlet.MIDlet;

/** Desktop stub of the MIDP 2.0 Display class. */
public final class Display {

    private static Display instance;
    private Displayable current;

    private Display() {
    }

    public static Display getDisplay(MIDlet midlet) {
        if (instance == null) {
            instance = new Display();
        }
        return instance;
    }

    public void setCurrent(Displayable next) {
        if (current != null) {
            current.shown = false;
            if (current instanceof Canvas) {
                ((Canvas) current).hideNotify();
            }
        }
        current = next;
        if (next != null) {
            next.shown = true;
            if (next instanceof Canvas) {
                ((Canvas) next).showNotify();
            }
        }
    }

    public Displayable getCurrent() {
        return current;
    }

    public void callSerially(Runnable runnable) {
        runnable.run();
    }

    public boolean vibrate(int duration) {
        return false;
    }
}
