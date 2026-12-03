# Pyrénées Race Training Tracker

```mermaid
flowchart TD
  home[Home screen] -->|plan a session| plan[Plan a session]
  home -->|log a ride| log[Log a ride]
  home -->|view progress| progress[Progress and segments]
  plan -->|saves| sessions[(Planned sessions)]
  log -->|saves| rides[(Logged rides)]
  rides -->|feeds| progress
  sessions -->|shown on| home
  progress -->|compare times| segments[(Named segments)]
```

## What it does
This app is for one cyclist preparing for a road race in the Pyrénées. It helps you plan your weekly training sessions and log each ride you complete by typing in the key numbers. It tracks your overall progress over time and lets you compare your times on named climbs like the Col du Tourmalet across different rides. Elevation profiles are drawn from the numbers you type in, with colour-coded slopes: green for easy gradients, orange for moderate ones, and red for slopes above 10%. The app has a cycling-themed dark background with bike icons throughout: next to each session, each logged ride, and all navigation buttons.

## Screens
- Home screen: shows the current week's planned sessions and a summary of recent activity, each with a bike icon next to it. From here you go to plan a session or log a ride. The whole app uses a dark cycling-themed background with bike icons on buttons and labels throughout.
- Plan a session: you pick a date, choose a session type (endurance, intervals, climbing, rest), set a target distance and elevation, and add notes. You can also mark the session as recurring, which repeats it every week on the same day until you delete it. The session is saved to the week view.
- Log a ride: you type in the ride date, distance in kilometres, total duration, total elevation gain in metres, and one or more segments with a name, the distance of that segment, its elevation gain, and your elapsed time. The app draws a simple elevation profile from those numbers with slopes colour-coded green for easy gradients, orange for moderate ones, and red for slopes above 10%.
- Progress and segments: shows charts of your distance, elevation and duration over time, with bike icons as markers. You can pick a named segment to see all your recorded times on it side by side, so you can follow your improvement.

## Data it keeps
- Planned sessions: date, session type, target distance, target elevation, notes, and whether the session repeats every week.
- Logged rides: date, distance in kilometres, total duration, total elevation gain in metres, and any segments with their name, distance, elevation gain and elapsed time.
- Named segments: segment name and all recorded times linked to it across rides.