package khatwa;

import java.util.ArrayDeque;
import java.util.Locale;

/** One exercise session: the live activity, the time spent on each one, and progress towards the goals. */
public final class Session {
    private static final int SMOOTH = 3;                // average the votes of the last three windows
    private static final double SURE = 0.5;             // below this the screen says "Not sure"
    private static final double STEP_SECONDS = SensorWindow.STEP / SensorWindow.RATE;
    private static final int WAVE = 512;

    public final SensorWindow sensors = new SensorWindow();
    private final Model model;
    private final ArrayDeque<double[]> recent = new ArrayDeque<>();
    private final double[] seconds;
    private final StringBuilder timeline = new StringBuilder();
    private final float[] gravity = new float[3];
    private final short[] wave = new short[WAVE];       // vertical acceleration in hundredths of g
    private long samples;
    private double lastWaveTime = Double.NEGATIVE_INFINITY;
    private int current = -1;                           // -1: not sure or not ready
    private double still, longestStill;
    private int walkGoal = 60, stairsGoal = 30;         // seconds
    private boolean ready;

    public Session(Model model) {
        this.model = model;
        seconds = new double[model.classes.length];
    }

    public void setGoals(int walkSeconds, int stairsSeconds) {
        synchronized (this) {
            walkGoal = walkSeconds;
            stairsGoal = stairsSeconds;
        }
    }

    public void reading(int stream, double time, float x, float y, float z) {
        sensors.add(stream, time, x, y, z);
        synchronized (this) {
            if (stream == SensorWindow.GRAVITY) {
                gravity[0] = x; gravity[1] = y; gravity[2] = z;
            } else if (stream == SensorWindow.ACCELERATION && time - lastWaveTime >= 0.018) {
                double size = Math.sqrt(gravity[0] * gravity[0] + gravity[1] * gravity[1] + gravity[2] * gravity[2]);
                // Android's gravity and acceleration both change sign, so their product does not.
                double vertical = size > 1 ? (x * gravity[0] + y * gravity[1] + z * gravity[2]) / size / SensorWindow.G : 0;
                wave[(int) (samples++ % WAVE)] = (short) Math.round(vertical * 100);
                lastWaveTime = time;
            }
        }
    }

    /** Classifies every window that is complete. Returns true when the prediction changed or was renewed. */
    public boolean update() {
        boolean changed = false;
        for (float[][] window = sensors.next(); window != null; window = sensors.next()) {
            double[] votes = model.votes(Features.of(window));
            boolean gap = sensors.takeBroken();
            synchronized (this) { classify(votes, gap); }
            changed = true;
        }
        return changed;
    }

    private void classify(double[] votes, boolean gap) {
        if (gap) recent.clear();
        recent.add(votes);
        if (recent.size() > SMOOTH) recent.removeFirst();
        double[] average = new double[votes.length];
        for (double[] one : recent) for (int i = 0; i < one.length; i++) average[i] += one[i] / recent.size();
        int best = Model.best(average);
        current = average[best] >= SURE ? best : -1;
        ready = true;
        if (current >= 0) seconds[current] += STEP_SECONDS;
        boolean resting = current >= 0 && (is("sit") || is("std"));
        still = resting ? still + STEP_SECONDS : 0;
        longestStill = Math.max(longestStill, still);
        timeline.append(current < 0 ? "-" : String.valueOf(current));
        if (timeline.length() > 3000) timeline.deleteCharAt(0);
    }

    private boolean is(String label) { return model.classes[current].equals(label); }

    private double time(String label) {
        for (int i = 0; i < seconds.length; i++) if (model.classes[i].equals(label)) return seconds[i];
        return 0;
    }

    public synchronized String activity() { return current < 0 ? (ready ? "unsure" : "waiting") : model.classes[current]; }
    public synchronized double walked() { return time("wlk") + time("jog"); }
    public synchronized double climbed() { return time("ups") + time("dws"); }
    public synchronized int walkGoal() { return walkGoal; }
    public synchronized int stairsGoal() { return stairsGoal; }

    /** The state for the web page, with the signal samples recorded after the given count. */
    public synchronized String json(long after) {
        long first = Math.max(after, Math.max(0, samples - WAVE));
        StringBuilder text = new StringBuilder("{\"activity\":\"").append(activity()).append("\",\"count\":").append(samples).append(",\"wave\":[");
        for (long i = first; i < samples; i++) text.append(i > first ? "," : "").append(wave[(int) (i % WAVE)]);
        text.append("],\"seconds\":{");
        for (int i = 0; i < seconds.length; i++) {
            text.append(i > 0 ? "," : "").append('"').append(model.classes[i]).append("\":").append(String.format(Locale.US, "%.1f", seconds[i]));
        }
        text.append("},\"classes\":\"").append(String.join(",", model.classes)).append("\",\"timeline\":\"").append(timeline.substring(Math.max(0, timeline.length() - 240)));
        return text.append(String.format(Locale.US, "\",\"walkGoal\":%d,\"stairsGoal\":%d,\"longestStill\":%.0f}", walkGoal, stairsGoal, longestStill)).toString();
    }
}
