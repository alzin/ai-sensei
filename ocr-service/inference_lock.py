"""One Paddle inference at a time per process.

Cloud Run sends an instance one request at a time, but the warm-up thread can
still be reading its blank page when the first request arrives. Two
predictions running at once crash the worker on paddlepaddle 3.2.2
("pure virtual method called", then SIGABRT or SIGSEGV), so every predict
call takes this lock.
"""

import threading

INFERENCE_LOCK = threading.Lock()
