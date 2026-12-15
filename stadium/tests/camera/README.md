# Camera acceptance tests (Playwright, Python)

Requires: `pip install playwright && playwright install chromium`, project deps installed, DB seeded.

    # starts `next dev` on :3111, runs the script, stops the server
    tests/camera/run_with_server.sh $PWD/tests/camera/cam_test.py     # exact eye position / lock / head limits per tribune
    TRIBS=EAST,NORTH tests/camera/run_with_server.sh $PWD/tests/camera/cam_test.py
    ALLSEATS=1 ...                                                   # first/middle/last seat of each row
    tests/camera/run_with_server.sh $PWD/tests/camera/cam_race.py     # rapid clicks, Back mid-flight, day/night, match switch

The app exposes a read-only camera probe only when the URL has `?camdebug=1`.
Note: `run_with_server.sh` has the project path hard-coded; edit line 2 for your machine.

## Spectator / booking tests
    tests/camera/run_with_server.sh $PWD/tests/camera/spectator_api.py   # API: spectators only for CONFIRMED tickets, per match, cancel removes them
    tests/camera/run_with_server.sh $PWD/tests/camera/shot2.py           # screenshots: /tmp/s_overview.png, /tmp/s_row.png
WARNING: spectator_api.py creates and cancels real bookings - run it on a copy of the database.
`?camfast=1` (test-only) shortens camera flights for slow software-GL runs.
