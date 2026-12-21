import json
from pathlib import Path

path = Path("data/import-staging/tgr-tiu-taksiran-paket-1-bulat-dan-pecahan-50-soal.json")
data = json.loads(path.read_text(encoding="utf-8"))
data["reviewStatus"] = "verified-source-visual"
data["counts"]["duplicateCandidates"] = 0
data["counts"]["itemsWithDuplicateCandidates"] = 0
data["duplicateCandidates"] = {}
data["promotion"]["importedQuestions"] = 50
data["promotion"]["heldQuestions"] = 0
data["promotion"]["heldItems"] = []
path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Paket 1 staging audit finalized: 50 questions verified, no false duplicate holds")
