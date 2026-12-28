"""Every number that belongs to my two clips. For yours, start here."""
FACE,LAPTOP='face.mov','laptop.mov'          # portrait, 4K, 60 fps. HDR is fine
FACE_FROM,FACE_TO=.85,4.0                    # seconds of face.mov to use
LAPTOP_FROM,LAPTOP_TO=.40,3.70               # seconds of laptop.mov to use
# frames of the finished reel, 30 fps
SWING=75.2                                   # the swing is at its fastest, and the clips change over
START=105                                    # the film starts playing on the laptop
FALL=18                                      # film frames before it is full screen. 18 is where the film's first cut is
# frames of the decoded clips, 60 fps
FACE_0=5                                     # the face.mov frame you see in reel frame 0
PLAY=82                                      # the laptop.mov frame that shows film frame 0. track.py prints what you need to find it
KEY=(1.722,1.800)                            # the sound of pressing play, in seconds of laptop.mov
# captions: each word and the second it is first heard. Words with * are gold
WORDS=[[('You',.140),('guys',.205),('have',.370),('*no',.465),('*idea',.560)],
       [('what',.685),('I',.870),('just',.935),('built',1.165),('*with',1.300),('*Claude',1.475)],
       [('Have',2.010),('a',2.155),('*look',2.205)]]
TALK_END=2.329                               # the last word is over
GRADE=dict(face=dict(gain=[1.16,1.14,1.12],contrast=.10,saturation=1.06,black=.012))
