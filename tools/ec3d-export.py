# EC3D（公開資料集，12/5）：作者的 data_3D.pickle → tools/ec3d.mjs 讀的 JSON（每一下一段，座標取 4 位小數）
# 資料：Zhao et al., "3D Pose Based Feedback for Physical Exercises", ACCV 2022；作者的 GitHub
#   https://github.com/Jacoo-Zhao/3D-Pose-Based-Feedback-For-Physical-Exercises 的 data/EC3D/data_3D.pickle
#   （12/5 下載的 SHA-256：a05c8b4f55f2f43637d2d6cbf40722807ea780f47e84090470bd100c927ebbdf）
# 資料沒有授權條款：只在自己的電腦用，不放進 repo（輸出放 datasets/，.gitignore 已經排除）；怎麼用見 docs/ec3d.md
#
# 為什麼要小心：pickle 是 Python 的存檔格式，讀檔時可以叫用任何程式（被動過手腳的檔案一打開就會執行）。
# 這裡只准叫用 numpy 建陣列的那幾個（_reconstruct、ndarray、dtype），其他一律拒絕；讀出來的陣列也只收數字
#
# 用法（在專案資料夾；要 numpy：python3 -m venv venv && venv/bin/pip install numpy）：
#   venv/bin/python -I tools/ec3d-export.py data_3D.pickle --out datasets/ec3d/ec3d.json
#   -I：不從目前的資料夾載入程式（下載的資料夾裡如果有 numpy.py 之類的檔案也不會被執行）
import argparse
import collections
import json
import os
import pickle
import sys

ALLOWED = {
    ('numpy.core.multiarray', '_reconstruct'), ('numpy._core.multiarray', '_reconstruct'),
    ('numpy', 'ndarray'), ('numpy', 'dtype'),
}


class SafeUnpickler(pickle.Unpickler):
    def find_class(self, module, name):
        if (module, name) not in ALLOWED:
            raise pickle.UnpicklingError('檔案裡要叫用不允許的程式：' + module + '.' + name)
        return super().find_class(module, name)


def load(path):
    with open(path, 'rb') as f:
        return SafeUnpickler(f, encoding='latin1').load()


# 作者的格式：{'labels': 文字陣列（格數, 5）：每一格 [動作, 受測者, 標籤, 第幾下, 第幾格]（數字也存成文字）,
#             'poses': 小數陣列（格數, 3, 25）：每一格 25 個點的 x、y、z}
# 回傳 [{ exercise, subject, label, rep, frames: [[[x, y, z] × 25] × 格數] }]，照檔案裡的順序
def sequences(data):
    import numpy as np
    if not isinstance(data, dict) or 'labels' not in data or 'poses' not in data:
        raise ValueError('不是 EC3D 的 data_3D.pickle（沒有 labels、poses）')
    labels, poses = data['labels'], data['poses']
    if not isinstance(poses, np.ndarray) or poses.dtype.kind != 'f' or poses.ndim != 3 or poses.shape[1:] != (3, 25):
        raise ValueError('poses 要是（格數, 3, 25）的小數陣列')
    if not isinstance(labels, np.ndarray) or labels.dtype.kind != 'U' or labels.shape != (poses.shape[0], 5):
        raise ValueError('labels 要是（格數, 5）的文字陣列，格數和 poses 一樣')
    groups = collections.OrderedDict()
    for i, (exercise, subject, label, rep, frame) in enumerate(labels.tolist()):
        if not (label.isdigit() and rep.isdigit() and frame.isdigit()):
            raise ValueError('第 ' + str(i) + ' 格的標籤、第幾下、第幾格不是數字')
        groups.setdefault((exercise, subject, int(label), int(rep)), []).append((int(frame), i))
    out = []
    for (exercise, subject, label, rep), items in groups.items():
        items.sort()
        frames = [[[round(float(poses[i, a, j]), 4) for a in range(3)] for j in range(25)] for _, i in items]
        out.append({'exercise': exercise, 'subject': subject, 'label': label, 'rep': rep, 'frames': frames})
    return out


def main():
    p = argparse.ArgumentParser(description='EC3D 的 data_3D.pickle → tools/ec3d.mjs 讀的 JSON')
    p.add_argument('pickle')
    p.add_argument('--out', required=True)
    a = p.parse_args()
    seqs = sequences(load(a.pickle))
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump({
            'source': 'EC3D (Zhao et al., ACCV 2022)', 'fps': 30, 'joints': 'OpenPose BODY_25',
            'axes': 'x 左右（+ 是標成左邊的那一側）、y 前後（+ 是前面）、z 上下（+ 是上面）',
            'sequences': seqs
        }, f, ensure_ascii=False)
    count = collections.Counter((s['exercise'], s['label']) for s in seqs)
    print(len(seqs), '段（每一段一下），', len({s['subject'] for s in seqs}), '位受測者 → ' + a.out)
    for (exercise, label), n in sorted(count.items()):
        print(' ', exercise, label, n, '段')


if __name__ == '__main__':
    try:
        main()
    except (pickle.UnpicklingError, ValueError) as err:
        print('讀不了：' + str(err), file=sys.stderr)
        sys.exit(1)
