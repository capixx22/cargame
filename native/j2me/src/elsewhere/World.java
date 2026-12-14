package elsewhere;

import java.util.Hashtable;
import java.util.Random;

/**
 * A whole world, generated from a single integer seed. Terrain is layered
 * value noise; signals live on deterministic hash-placed spots in 46 m cells,
 * so the land is endless but identical for the same seed.
 */
public final class World {

    public static final float CELL = 46f;
    public static final int MAX_SIGNALS = 14;

    private static final String[] NAME_A = {
        "Amber", "Quiet", "Glass", "Hollow", "Velvet", "Copper", "Slow",
        "Wandering", "Pale", "Long", "Soft", "Salt", "Distant", "Golden",
        "Still", "Open", "Low", "Bright", "Far", "Mellow"
    };
    private static final String[] NAME_B = {
        "Reach", "Basin", "Flats", "Pass", "Meadow", "Ridge", "Expanse",
        "Harbor", "Drift", "Valley", "Plateau", "Shore", "Run", "Field",
        "Crossing", "Terrace", "Rest", "Approach", "Bend", "Horizon"
    };

    public final int seed;
    public final String name;
    public final Palette palette;

    private final Hashtable collected = new Hashtable();

    public World(int seed) {
        this.seed = seed;
        Random random = new Random(seed);
        palette = Palette.ALL[random.nextInt(Palette.ALL.length)];
        name = NAME_A[random.nextInt(NAME_A.length)] + " "
            + NAME_B[random.nextInt(NAME_B.length)];
    }

    private static int hashInt(int x, int z, int salt) {
        int h = x * 0x1F1F1F1F + z * 0x27D4EB2D + salt * 0x165667B1;
        h ^= h >>> 15;
        h *= 0x2545F491;
        h ^= h >>> 13;
        h *= 0x27D4EB2D;
        h ^= h >>> 16;
        return h;
    }

    private static float rand01(int x, int z, int salt) {
        return (hashInt(x, z, salt) & 0x7FFFFFFF) / 2147483647f;
    }

    private static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }

    private static int floor(float v) {
        int i = (int) v;
        return v < i ? i - 1 : i;
    }

    private static float noise(float x, float z, int salt) {
        int ix = floor(x);
        int iz = floor(z);
        float fx = x - ix;
        float fz = z - iz;
        fx = fx * fx * (3f - 2f * fx);
        fz = fz * fz * (3f - 2f * fz);
        float a = rand01(ix, iz, salt);
        float b = rand01(ix + 1, iz, salt);
        float c = rand01(ix, iz + 1, salt);
        float d = rand01(ix + 1, iz + 1, salt);
        float top = a + (b - a) * fx;
        float bottom = c + (d - c) * fx;
        return top + (bottom - top) * fz;
    }

    /** Terrain altitude in metres, roughly -35 .. +35. */
    public float height(float x, float z) {
        float h = 0f;
        h += (noise(x * 0.0115f + 7.31f, z * 0.0115f - 3.17f, seed + 11)
            - 0.5f) * 62f;
        h += (noise(x * 0.034f - 2.7f, z * 0.034f + 9.1f, seed + 37)
            - 0.5f) * 16f;
        h += (noise(x * 0.091f + 13.7f, z * 0.091f + 4.3f, seed + 73)
            - 0.5f) * 4.4f;
        h += (noise(x * 0.27f - 5.9f, z * 0.27f + 1.9f, seed + 101)
            - 0.5f) * 1.2f;
        return h;
    }

    private static int cellOf(float v) {
        return floor(v / CELL);
    }

    private boolean hasSignal(int cx, int cz) {
        // Every world gets a small cluster near the spawn so the first drive
        // has something to chase; the rest is pure hash placement.
        if (cx >= -1 && cx <= 1 && cz >= 0 && cz <= 1) {
            return true;
        }
        return rand01(cx, cz, seed + 17) > 0.36f;
    }

    private float signalX(int cx, int cz) {
        return (cx + 0.16f + 0.68f * rand01(cx, cz, seed + 29)) * CELL;
    }

    private float signalZ(int cx, int cz) {
        return (cz + 0.16f + 0.68f * rand01(cx, cz, seed + 43)) * CELL;
    }

    private static int key(int cx, int cz) {
        return cx * 73856093 ^ cz * 19349663;
    }

    /**
     * Collect any signal under the car. Returns how many were picked up this
     * frame (usually 0 or 1).
     */
    public int collect(float carX, float carZ) {
        int ccx = cellOf(carX);
        int ccz = cellOf(carZ);
        int found = 0;
        for (int cz = ccz - 1; cz <= ccz + 1; cz++) {
            for (int cx = ccx - 1; cx <= ccx + 1; cx++) {
                if (!hasSignal(cx, cz)) {
                    continue;
                }
                Integer id = new Integer(key(cx, cz));
                if (collected.containsKey(id)) {
                    continue;
                }
                float dx = signalX(cx, cz) - carX;
                float dz = signalZ(cx, cz) - carZ;
                if (dx * dx + dz * dz < 36f) {
                    collected.put(id, id);
                    found++;
                }
            }
        }
        return found;
    }

    /**
     * Gather the nearest uncollected signals ahead, sorted near-to-far.
     * Fills the supplied arrays (length MAX_SIGNALS) and returns the count.
     */
    public int gatherSignals(float carX, float carZ, float sinH, float cosH,
                             float maxDistance, float[] outX, float[] outZ,
                             float[] outDist) {
        int limit = outX.length;
        int count = 0;
        int ccx = cellOf(carX);
        int ccz = cellOf(carZ);
        int span = 3;
        float max2 = maxDistance * maxDistance;
        for (int cz = ccz - span; cz <= ccz + span; cz++) {
            for (int cx = ccx - span; cx <= ccx + span; cx++) {
                if (!hasSignal(cx, cz)) {
                    continue;
                }
                float wx = signalX(cx, cz);
                float wz = signalZ(cx, cz);
                float dx = wx - carX;
                float dz = wz - carZ;
                float d2 = dx * dx + dz * dz;
                if (d2 > max2) {
                    continue;
                }
                if (dx * sinH + dz * cosH < 3f) {
                    continue;
                }
                float d = (float) Math.sqrt(d2);
                int at;
                if (count < limit) {
                    at = count;
                    count++;
                } else if (d < outDist[limit - 1]) {
                    at = limit - 1;
                } else {
                    continue;
                }
                while (at > 0 && outDist[at - 1] > d) {
                    outX[at] = outX[at - 1];
                    outZ[at] = outZ[at - 1];
                    outDist[at] = outDist[at - 1];
                    at--;
                }
                outX[at] = wx;
                outZ[at] = wz;
                outDist[at] = d;
            }
        }
        return count;
    }
}
