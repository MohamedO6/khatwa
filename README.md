# Khatwa: your phone knows what you are doing

**Open the talk: https://khatwa-rouge.vercel.app**

Khatwa is Arabic for "step". A course project for CIE 317 Machine Learning at Zewail City for Science and Technology, by Mohamed Tamer, Omar Ihab, Mazen Adel and Omar Elsayed.

A phone in the pocket recognizes six activities (walking, jogging, going up, going down, sitting, standing) with classical machine learning. This repository has two parts:

- `presentation/`: the interactive 3D talk. The moving signals are real recordings.
- `phone_app/`: Khatwa, an Android app that runs the model on the phone and shows the session live on a laptop.

## Results

| | Macro-F1 |
|---|---|
| First model, on our phones | 0.785 |
| Final model, trained with public data only | 0.665 |
| Final model, trained with our recordings too | 0.935 |

Each score is for people who were left out of training. Only four people were tested, and the same four were used to choose the model, so 0.935 is probably a little optimistic.

## Run the talk

```
cd presentation
npm ci
npm run dev
```

Open http://localhost:5317.

| Key | Action |
|---|---|
| Right, Left, Space | Next and previous step |
| 1 to 6 | Choose an activity |
| N | Notes for the speaker, with a clock |
| Q | Detailed results for questions |
| F | Full screen |
| M | Sound on or off |

To publish it on Vercel, import this repository and choose `presentation` as the root directory.

## Get the phone app

GitHub builds the app after every push. Open **Actions**, choose the last run of **Phone app**, and download `khatwa-apk`.

1. Install it on an Android 8 or newer phone and press **Start**.
2. Put the phone in a front trouser pocket.
3. On a laptop on the same Wi-Fi, open the address on the phone screen and type the six-digit code.

The model runs on the phone and nothing is sent to the internet. The page can also ring when a sitting person gets up. The first answer needs about five seconds of movement.

## Limits

The app is a student prototype, not a medical device. The alarm scene in the talk is acted. We used AI tools to help write the code and the pages, and the team is responsible for checking them.

MotionSense, the public dataset, is by Malekzadeh et al.
