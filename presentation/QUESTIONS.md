# Questions the jury may ask

Short answers that every team member should be able to say. The numbers are in the report.

1. **Did you choose the model on the people you test on?**
   Yes. The person being tested is never in training, but we chose the features and settings with the same four people. So 0.935 is probably a little optimistic. We also added eight P01 recordings after seeing earlier errors. The honest next test is new people.
2. **P02 is your worst person. Are the labels right?**
   We are not sure. P02's two upstairs recordings hold 65 of the 134 errors. The up and down labels of P02 were decided from the turning direction, so the label may be wrong, or this person climbs in an unusual way. We kept the recordings and did not change the labels to improve the score. Using the turning direction for a label is a weakness: the mirror test checks the model, not the labels. Only new recordings with labels written at the time can settle it.
3. **Is the vote worth it?**
   Only a little: 0.935 against 0.930 for the SVM alone. We keep it because the three models make different mistakes.
4. **What do AR and ARIMA add?**
   About one point (0.935 against 0.924 without them). The most useful group is the features lined up with gravity: without them the score falls by 4.8 points.
5. **Will it work on me?**
   We do not know. The four people scored between 0.845 and 0.993, and a new person can fall outside this range.
6. **Why no deep learning?**
   The course asks for classical machine learning, and we have few people.
7. **You train on mirrored copies and test on mirrored signals. Is the shortcut really gone?**
   Not fully proven. Without the copies the final model already scored 0.886 on mirrored signals, so it depends less on the turn than the earlier model. Real recordings on other stairs are the next test.
8. **Is the alarm scene real?**
   No, it is acted. The model needs a window of five seconds, so a real alarm comes a few seconds after the change.
