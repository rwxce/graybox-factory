"""Make one instrumental track with a local ACE-Step 1.5 checkout.

Run it from the checkout, with its own environment:
  uv run --no-sync python <skill>/kit/generate.py "funky rally, bright synth lead" --bpm 120 --seconds 40 --seed 7 --out takes
"""
import argparse
import os
import sys

parser = argparse.ArgumentParser()
parser.add_argument("caption")
parser.add_argument("--bpm", type=int, default=120)
parser.add_argument("--seconds", type=float, default=40)
parser.add_argument("--key", default="")
parser.add_argument("--seed", type=int, default=7)
parser.add_argument("--out", default="takes")
args = parser.parse_args()

root = os.getcwd()
sys.path.insert(0, root)
from acestep.handler import AceStepHandler  # noqa: E402
from acestep.inference import GenerationConfig, GenerationParams, generate_music  # noqa: E402
from acestep.llm_inference import LLMHandler  # noqa: E402

dit = AceStepHandler()
message, ready = dit.initialize_service(project_root=root, config_path="acestep-v15-turbo", device="auto")
if not ready:
    sys.exit(message)

# The language model is skipped: the caption, tempo and key below go straight to the music model.
result = generate_music(
    dit,
    LLMHandler(),
    GenerationParams(
        caption=f"{args.caption}, instrumental, steady energy, no intro, no fade out",
        lyrics="[Instrumental]",
        instrumental=True,
        bpm=args.bpm,
        duration=args.seconds,
        keyscale=args.key,
        timesignature="4",
        thinking=False,
        use_cot_metas=False,
        use_cot_caption=False,
        use_cot_language=False,
        seed=args.seed,
    ),
    GenerationConfig(batch_size=1, use_random_seed=False, seeds=[args.seed], audio_format="wav"),
    save_dir=args.out,
)
if not result.success:
    sys.exit(result.error)
for audio in result.audios:
    print(audio["path"])
