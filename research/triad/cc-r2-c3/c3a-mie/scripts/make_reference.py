"""CC-R2-C3 Gate C3-A: independent Mie reference values from miepython (S. Prahl, MIT licence), an implementation
written independently of sim/mie.ts. Only computed numbers are archived; the package is not vendored.
miepython uses m = n - i*kappa (absorbing), the same sign as this repository's e^{+jwt} convention.
Run: python3 -m venv venv && venv/bin/pip install miepython==3.4.0 && venv/bin/python make_reference.py > ../outputs/mie-reference.json
"""
import json, miepython
cases = [
    (1.55, 0.0, 5.213), (1.33, 0.0, 0.1), (1.33, 0.0, 1.0), (1.33, 0.0, 10.0), (1.33, 0.0, 100.0),
    (1.5, -0.1, 1.0), (1.5, -0.1, 5.0), (1.5, -1.0, 2.0), (2.0, -0.5, 20.0), (4.0, -0.0, 3.0),
    (1.0, 0.0, 2.0), (1.5, -0.01, 50.0), (10.0, -10.0, 1.0), (1.2, -0.001, 300.0), (1.5, 0.0, 1000.0),
]
out = []
for nre, nim, x in cases:
    m = complex(nre, nim)
    qext, qsca, qback, g = miepython.efficiencies_mx(m, x)
    mu = [1.0, 0.5, 0.0, -0.5, -1.0]
    s1, s2 = miepython.S1_S2(m, x, mu, norm='bohren')
    out.append({"m": [nre, nim], "x": x, "Qext": float(qext), "Qsca": float(qsca), "Qback": float(qback), "g": float(g),
                "mu": mu, "absS1": [float(abs(v)) for v in s1], "absS2": [float(abs(v)) for v in s2]})
print(json.dumps({"source": "miepython " + miepython.__version__ + " efficiencies_mx and S1_S2(norm='bohren')", "cases": out}, indent=1))
