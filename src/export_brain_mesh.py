from pathlib import Path

import nibabel as nib
import numpy as np
import pandas as pd
import trimesh
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes

ROOT = Path(__file__).resolve().parent.parent
PROCESSED = ROOT / "datasets" / "processed"
OUTPUT = ROOT / "docs" / "data" / "brain.glb"

PADDING = 4
SMOOTHING = 0.8
MAX_FACES = 700

BRAIN_TO_SCREEN = np.array([
    [1, 0, 0, 0],
    [0, 0, 1, 0],
    [0, -1, 0, 0],
    [0, 0, 0, 1],
])


def region_mesh(atlas, affine, region_id):
    voxels = np.argwhere(atlas == region_id)
    start = voxels.min(axis=0) - PADDING
    stop = voxels.max(axis=0) + PADDING + 1
    box = tuple(slice(low, high) for low, high in zip(start, stop))

    mask = gaussian_filter((atlas[box] == region_id).astype(float), SMOOTHING)
    vertices, faces, _, _ = marching_cubes(mask, level=mask.max() / 2, gradient_direction="ascent")

    mesh = trimesh.Trimesh(vertices + start, faces)
    mesh.apply_transform(BRAIN_TO_SCREEN @ affine)
    if len(mesh.faces) > MAX_FACES:
        mesh = mesh.simplify_quadric_decimation(face_count=MAX_FACES)
    return mesh


def main():
    image = nib.load(PROCESSED / "mel_boggle_d_atlas_int32.nii.gz")
    atlas = np.pad(np.asarray(image.dataobj), PADDING)
    affine = image.affine @ trimesh.transformations.translation_matrix([-PADDING] * 3)
    region_ids = pd.read_csv(PROCESSED / "mel_boggle_d_atlas_info.csv")["id"]

    scene = trimesh.Scene()
    for index, region_id in enumerate(region_ids):
        name = f"region_{index}"
        scene.add_geometry(region_mesh(atlas, affine, region_id), node_name=name, geom_name=name)
    scene.export(OUTPUT)


if __name__ == "__main__":
    main()
