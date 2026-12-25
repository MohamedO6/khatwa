package khatwa;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;

/** The trained model: an SVM, 300 trees and a logistic regression that vote. */
public final class Model {
    private static final double SVM_TIE_BREAK = 0.001;

    public final String[] classes;
    private final double[] mean, scale, intercept, svmIntercept;
    private final double[][] weights, dual;
    private final float[][] support;
    private final int[] supportCount;
    private final double gamma;
    private final Tree[] trees;

    private static final class Tree {
        int[] feature, left, right;     // a negative feature marks a leaf
        double[] threshold;
        float[][] leaves;
    }

    public Model(InputStream stream) throws IOException {
        try (DataInputStream in = new DataInputStream(new BufferedInputStream(stream, 1 << 16))) {
            int classCount = in.readInt(), featureCount = in.readInt();
            classes = new String[classCount];
            for (int i = 0; i < classCount; i++) {
                byte[] name = new byte[3];
                in.readFully(name);
                classes[i] = new String(name, "US-ASCII");
            }
            mean = doubles(in, featureCount);
            scale = doubles(in, featureCount);
            weights = new double[classCount][];
            for (int i = 0; i < classCount; i++) weights[i] = doubles(in, featureCount);
            intercept = doubles(in, classCount);
            int supportTotal = in.readInt();
            supportCount = ints(in, classCount);
            gamma = in.readDouble();
            svmIntercept = doubles(in, classCount * (classCount - 1) / 2);
            dual = new double[classCount - 1][];
            for (int i = 0; i < classCount - 1; i++) dual[i] = doubles(in, supportTotal);
            support = new float[supportTotal][];
            for (int i = 0; i < supportTotal; i++) support[i] = floats(in, featureCount);
            trees = new Tree[in.readInt()];
            for (int i = 0; i < trees.length; i++) {
                Tree tree = trees[i] = new Tree();
                int nodes = in.readInt();
                tree.feature = ints(in, nodes);
                tree.threshold = doubles(in, nodes);
                tree.left = ints(in, nodes);
                tree.right = ints(in, nodes);
                tree.leaves = new float[in.readInt()][];
                for (int k = 0; k < tree.leaves.length; k++) tree.leaves[k] = floats(in, classCount);
            }
        }
    }

    private static byte[] bytes(DataInputStream in, int count) throws IOException {
        byte[] data = new byte[count];
        in.readFully(data);
        return data;
    }

    private static double[] doubles(DataInputStream in, int count) throws IOException {
        double[] values = new double[count];
        java.nio.ByteBuffer.wrap(bytes(in, count * 8)).asDoubleBuffer().get(values);
        return values;
    }

    private static float[] floats(DataInputStream in, int count) throws IOException {
        float[] values = new float[count];
        java.nio.ByteBuffer.wrap(bytes(in, count * 4)).asFloatBuffer().get(values);
        return values;
    }

    private static int[] ints(DataInputStream in, int count) throws IOException {
        int[] values = new int[count];
        java.nio.ByteBuffer.wrap(bytes(in, count * 4)).asIntBuffer().get(values);
        return values;
    }

    /** The class chosen by the SVM, the trees and the logistic regression, in this order. */
    public int[] choices(float[] features) {
        double[] scaled = new double[features.length];
        for (int i = 0; i < scaled.length; i++) scaled[i] = (features[i] - mean[i]) / scale[i];
        return new int[] {svm(scaled), forest(features), logistic(scaled)};
    }

    /** Share of the votes for each class. */
    public double[] votes(float[] features) {
        int[] choices = choices(features);
        double[] share = new double[classes.length];
        for (int choice : choices) share[choice] += 1.0 / choices.length;
        share[choices[0]] += SVM_TIE_BREAK;
        for (int i = 0; i < share.length; i++) share[i] /= 1 + SVM_TIE_BREAK;
        return share;
    }

    private int logistic(double[] scaled) {
        double[] score = intercept.clone();
        for (int c = 0; c < score.length; c++) for (int i = 0; i < scaled.length; i++) score[c] += weights[c][i] * scaled[i];
        return best(score);
    }

    private int forest(float[] features) {
        double[] score = new double[classes.length];
        for (Tree tree : trees) {
            int node = 0;
            while (tree.feature[node] >= 0) node = features[tree.feature[node]] <= tree.threshold[node] ? tree.left[node] : tree.right[node];
            float[] leaf = tree.leaves[-1 - tree.feature[node]];
            for (int c = 0; c < score.length; c++) score[c] += leaf[c];
        }
        return best(score);
    }

    /** One small contest for each pair of classes. The class with most wins is chosen. */
    private int svm(double[] scaled) {
        double[] kernel = new double[support.length];
        for (int s = 0; s < support.length; s++) {
            double distance = 0;
            float[] vector = support[s];
            for (int i = 0; i < scaled.length; i++) {
                double difference = scaled[i] - vector[i];
                distance += difference * difference;
            }
            kernel[s] = Math.exp(-gamma * distance);
        }
        int[] start = new int[classes.length];
        for (int c = 1; c < start.length; c++) start[c] = start[c - 1] + supportCount[c - 1];
        double[] wins = new double[classes.length];
        int pair = 0;
        for (int a = 0; a < classes.length; a++) {
            for (int b = a + 1; b < classes.length; b++, pair++) {
                double sum = svmIntercept[pair];
                for (int s = start[a]; s < start[a] + supportCount[a]; s++) sum += dual[b - 1][s] * kernel[s];
                for (int s = start[b]; s < start[b] + supportCount[b]; s++) sum += dual[a][s] * kernel[s];
                wins[sum > 0 ? a : b]++;
            }
        }
        return best(wins);
    }

    static int best(double[] values) {
        int best = 0;
        for (int i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
        return best;
    }
}
