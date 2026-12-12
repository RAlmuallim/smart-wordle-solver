"""Train a 19 -> 64 -> 32 -> 1 information-gain estimator on local teacher data."""
import copy
import datetime
import json
import os
from pathlib import Path

import numpy as np
import torch
from torch import nn

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".solver-cache" / "training"
torch.manual_seed(42)
torch.set_num_threads(min(4, os.cpu_count() or 1))
metadata = json.loads((DATA / "metadata.json").read_text())


def load(split):
    x = np.fromfile(DATA / f"{split}-features.f32", dtype="<f4").reshape(-1, 19)
    y = np.fromfile(DATA / f"{split}-targets.f32", dtype="<f4").reshape(-1, 1)
    assert len(x) == len(y) == metadata["rows"][split] and len(x) > 0
    assert np.isfinite(x).all() and np.isfinite(y).all()
    return torch.from_numpy(x), torch.from_numpy(y)


x_train, y_train = load("train")
x_val, y_val = load("validation")
model = nn.Sequential(nn.Linear(19, 64), nn.ReLU(), nn.Linear(64, 32), nn.ReLU(), nn.Linear(32, 1))
optimizer = torch.optim.Adam(model.parameters(), lr=0.001)
criterion = nn.MSELoss()
best_loss = float("inf")
best_state = None
stale = 0
epochs = 0
print(f"Training on CPU: {len(x_train):,} rows; validating on {len(x_val):,} rows", flush=True)
for epoch in range(50):
    model.train()
    order = torch.randperm(len(x_train))
    for indices in order.split(1024):
        optimizer.zero_grad()
        loss = criterion(model(x_train[indices]), y_train[indices])
        loss.backward()
        optimizer.step()
    model.eval()
    with torch.no_grad():
        val_loss = criterion(model(x_val), y_val).item()
    epochs = epoch + 1
    print(f"Epoch {epochs:02}: validation MSE {val_loss:.6f}", flush=True)
    if val_loss < best_loss - 0.000001:
        best_loss = val_loss
        best_state = copy.deepcopy(model.state_dict())
        stale = 0
    else:
        stale += 1
        if stale >= 8:
            break

assert best_state is not None
model.load_state_dict(best_state)
model.eval()
layers = [layer for layer in model if isinstance(layer, nn.Linear)]
export = {
    "featureVersion": 1,
    "dictionaryId": metadata["dictionaryId"],
    "trainedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "architecture": [19, 64, 32, 1],
    "layers": [{"weights": layer.weight.detach().tolist(), "bias": layer.bias.detach().tolist()} for layer in layers],
    "training": {
        "method": "Supervised imitation of normalized entropy scores",
        "seed": 42,
        "epochs": epochs,
        "trainRows": len(x_train),
        "validationRows": len(x_val),
        "validationMSE": best_loss,
        "torchVersion": torch.__version__,
        "splitCounts": {name: len(words) for name, words in metadata["splits"].items()},
        "generatedGames": {name: len(words) for name, words in metadata["generatedGames"].items()},
    },
}
model_path = ROOT / "public" / "neural-model.json"
temporary = model_path.with_suffix(".json.tmp")
temporary.write_text(json.dumps(export, separators=(",", ":")), encoding="utf-8")
temporary.replace(model_path)
with torch.no_grad():
    examples = x_val[:16]
    parity = {"inputs": examples.tolist(), "predictions": model(examples).flatten().tolist()}
(DATA / "parity.json").write_text(json.dumps(parity), encoding="utf-8")
print(f"Exported {model_path}; best validation MSE {best_loss:.6f}", flush=True)
