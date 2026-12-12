package javax.microedition.midlet;

/**
 * Desktop stub of the MIDP 2.0 MIDlet class. This file is compiled only for
 * the offscreen smoke test and is declared as -libraryjars for the build; it
 * never ends up in the shipped JAR.
 */
public abstract class MIDlet {

    protected MIDlet() {
    }

    protected abstract void startApp() throws MIDletStateChangeException;

    protected abstract void pauseApp();

    protected abstract void destroyApp(boolean unconditional)
        throws MIDletStateChangeException;

    public final void notifyDestroyed() {
    }

    public final void notifyPaused() {
    }

    public final String getAppProperty(String key) {
        return null;
    }

    public final void resumeRequest() {
    }

    public final boolean isImplicitlyDestroyed() {
        return false;
    }
}
