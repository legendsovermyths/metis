# Cracking the Black Box: The Math and Mechanics of FFT and NTT

<!-- PAGE 1 -->

## The Two Faces of a Polynomial

### Coefficient Form vs. Point-Value Form

A polynomial $P(x)$ of degree at most $d$ has two standard representations.

The first is **coefficient form**, which stores the $d + 1$ numbers $(a_0, a_1, \dots, a_d)$ in

$$P(x) = a_0 + a_1 x + a_2 x^2 + \dots + a_d x^d.$$

The second is **point-value form**, which stores the value of $P$ at $d + 1$ distinct points:

$$\{(x_0, y_0), (x_1, y_1), \dots, (x_d, y_d)\}, \quad \text{where } y_k = P(x_k) \text{ and } x_j \ne x_k \text{ for } j \ne k.$$

Any $d + 1$ distinct points uniquely determine a polynomial of degree at most $d$. Existence follows from Lagrange interpolation, which constructs a polynomial passing through any given $d + 1$ pairs. Uniqueness is a short root count: if two polynomials $P$ and $Q$ of degree at most $d$ agree at $d + 1$ distinct points, then $P(x) - Q(x)$ has degree at most $d$ and at least $d + 1$ roots. Because a non-zero polynomial of degree at most $d$ has at most $d$ roots, $P(x) - Q(x)$ must be identically zero, so $P = Q$.

Both representations carry the exact same information, but they behave very differently under multiplication.

#### Multiplication in Coefficient Form: $O(n^2)$

Let $A(x)$ and $B(x)$ be polynomials with $n$ coefficients each (degree at most $n - 1$). Their product $C(x) = A(x)B(x)$ has degree at most $2n - 2$, and each output coefficient is a sum of cross-terms:

$$c_k = \sum_{i + j = k} a_i b_j.$$

To compute all $2n - 1$ coefficients directly, a schoolbook nested loop multiplies every $a_i$ by every $b_j$ and adds the result to $c_{i+j}$. That loop performs $n^2$ multiplications, taking $O(n^2)$ time.

#### Multiplication in Point-Value Form: $O(n)$

Now suppose $A$ and $B$ are given in point-value form at the *same* $x$-coordinates. Because $C(x)$ can have degree up to $\deg(A) + \deg(B)$, we need at least $m = \deg(A) + \deg(B) + 1$ distinct points to pin down $C$ uniquely. For two polynomials of degree $n - 1$, $m = 2n - 1$.

At every shared point $x_k$, the product polynomial satisfies

$$C(x_k) = A(x_k) \cdot B(x_k).$$

Different indices never interact. Computing the point-value form of $C$ takes a single pass of $m$ scalar multiplications on the $y$-coordinates, which runs in $O(n)$ time.

#### A Concrete Example

Take $A(x) = 1 + 2x$ and $B(x) = 3 + x$. Both have degree $1$, so their product $C(x) = A(x)B(x)$ has degree $2$ and requires $2 + 1 = 3$ distinct points.

In coefficient form, we accumulate all $2 \times 2 = 4$ cross-terms:

$$C(x) = (1 \cdot 3) + (1 \cdot 1 + 2 \cdot 3)x + (2 \cdot 1)x^2 = 3 + 7x + 2x^2.$$

In point-value form, evaluate both polynomials at the shared points $x = 0, 1, 2$:

- $A(x)$ gives $(A(0), A(1), A(2)) = (1, 3, 5)$.
- $B(x)$ gives $(B(0), B(1), B(2)) = (3, 4, 5)$.

Multiply the $y$-values coordinate by coordinate:

$$(1 \cdot 3,\; 3 \cdot 4,\; 5 \cdot 5) = (3, 12, 25).$$

Check these values against $C(x) = 3 + 7x + 2x^2$:

$$C(0) = 3, \qquad C(1) = 3 + 7 + 2 = 12, \qquad C(2) = 3 + 14 + 8 = 25.$$

The pairs $(0, 3)$, $(1, 12)$, and $(2, 25)$ match $C(x)$ exactly. By uniqueness, no other polynomial of degree at most $2$ passes through those three points.

#### The Representation Trade-Off

This gives a three-step plan for multiplying two coefficient-form polynomials:

1. **Evaluate** $A$ and $B$ at at least $\deg(A) + \deg(B) + 1$ shared points to switch to point-value form.
2. **Multiply** the $y$-values pointwise in $O(n)$ time.
3. **Interpolate** the resulting pairs back into coefficient form.

Point-value form eliminates the $O(n^2)$ cross-term loop. Whether this plan beats schoolbook multiplication depends entirely on the cost of converting between the two forms.

<!-- PAGE 2 -->

### The Real Bottleneck: Choosing the Evaluation Points

In the three-step multiplication plan, pointwise multiplication is already $O(n)$. That means the entire runtime comes down to the two conversion steps:

1. **Evaluation**: converting coefficient form to point-value form.
2. **Interpolation**: converting point-value form back to coefficient form.

If either step takes $\Theta(n^2)$ time, the whole algorithm is no faster than schoolbook multiplication. Beating $O(n^2)$ polynomial multiplication reduces strictly to making evaluation and interpolation run in subquadratic time.

#### Why Arbitrary Points Cost $\Theta(n^2)$

Consider evaluating a polynomial of degree $n - 1$,

$$P(x) = a_0 + a_1 x + a_2 x^2 + \dots + a_{n-1} x^{n-1},$$

at a single point $x_0$. The standard optimal way to evaluate $P(x_0)$ without precomputed structure is **Horner's method**, which factors $P(x)$ into nested multiplications:

$$P(x) = a_0 + x\bigl(a_1 + x(a_2 + \dots + x \cdot a_{n-1})\bigr).$$

Evaluating this nested expression at one point $x_0$ performs $n - 1$ multiplications and $n - 1$ additions—$\Theta(n)$ operations in total. You cannot do better for a single arbitrary point because every coefficient $a_i$ can affect the result.

When you need the value of $P$ at $n$ arbitrary points $x_0, x_1, \dots, x_{n-1}$, running Horner's method once per point takes

$$n \times (n - 1) = \Theta(n^2)$$

multiplications and additions. Standard interpolation formulas (such as Lagrange or Newton interpolation) on $n$ arbitrary points hit the exact same $\Theta(n^2)$ wall. Evaluating at arbitrary points simply trades one $O(n^2)$ nested loop for another.

#### Concrete Example: Zero Shared Work

Take the degree-$3$ polynomial

$$P(x) = 2 + 3x + x^2 + 4x^3$$

with Horner form $P(x) = 2 + x\bigl(3 + x(1 + 4x)\bigr)$, and evaluate it at four arbitrary points $x \in \{1, 2, 3, 5\}$.

| Point $x$ | Powers $(x, x^2, x^3)$ | Horner step 1 ($1 + 4x$) | Horner step 2 ($3 + x \cdot s_1$) | Final $P(x) = 2 + x \cdot s_2$ |
| :--- | :--- | :--- | :--- | :--- |
| $1$ | $(1, 1, 1)$ | $1 + 4(1) = 5$ | $3 + 1(5) = 8$ | $2 + 1(8) = 10$ |
| $2$ | $(2, 4, 8)$ | $1 + 4(2) = 9$ | $3 + 2(9) = 21$ | $2 + 2(21) = 44$ |
| $3$ | $(3, 9, 27)$ | $1 + 4(3) = 13$ | $3 + 3(13) = 42$ | $2 + 3(42) = 128$ |
| $5$ | $(5, 25, 125)$ | $1 + 4(5) = 21$ | $3 + 5(21) = 108$ | $2 + 5(108) = 542$ |

Look across the four rows. Neither the powers $(x, x^2, x^3)$ nor any of the intermediate Horner values overlap:

- $x = 1$ produces $(5, 8, 10)$
- $x = 2$ produces $(9, 21, 44)$
- $x = 3$ produces $(13, 42, 128)$
- $x = 5$ produces $(21, 108, 542)$

Knowing $P(1)$, $P(2)$, and $P(3)$—and every intermediate number computed along the way—saves zero operations when computing $P(5)$. Each point starts from scratch and pays the full $3$ multiplications and $3$ additions, for $4 \times 3 = 12$ multiplications overall.

#### Our One Degree of Freedom

In general multipoint evaluation, the evaluation points $x_0, x_1, \dots, x_{n-1}$ are part of the input. In polynomial multiplication, they are not.

Because *any* $n$ distinct points uniquely determine a degree-$(n - 1)$ polynomial, **we get to choose the evaluation points**. That choice is our single degree of freedom.

Evaluating at $n$ unrelated points forces $n$ independent $\Theta(n)$ computations because there is no algebraic relationship between the rows of the table above. To break the $O(n^2)$ barrier, we must pick a batch of $n$ points with built-in **algebraic symmetry**—points whose powers and sub-expressions collide across different $x_k$ values, so that intermediate work computed for one point is directly reused by others.

<!-- PAGE 3 -->

## Why Roots of Unity Are the Trick

### Exploiting Parity with Opposite Pairs

The simplest algebraic symmetry between two points is opposite signs: $x$ and $-x$.

When you raise $-x$ to an even power, the minus sign disappears: $(-x)^{2k} = x^{2k}$. When you raise $-x$ to an odd power, the minus sign comes out front: $(-x)^{2k+1} = -x^{2k+1}$. Separating a polynomial by the parity of its exponents lets us reuse almost all the work for $P(x)$ when computing $P(-x)$.

#### The Even-Odd Split

Let $P(x)$ be a polynomial of degree at most $n - 1$, where $n$ is even:

$$P(x) = a_0 + a_1 x + a_2 x^2 + a_3 x^3 + \dots + a_{n-2} x^{n-2} + a_{n-1} x^{n-1}.$$

Group the even-indexed terms and the odd-indexed terms, then factor one power of $x$ out of the odd group:

$$P(x) = \bigl(a_0 + a_2 x^2 + \dots + a_{n-2} x^{n-2}\bigr) + x\bigl(a_1 + a_3 x^2 + \dots + a_{n-1} x^{n-2}\bigr).$$

Every remaining power of $x$ inside both parentheses is even, so both expressions are polynomials in $x^2$. Define two half-sized polynomials, each of degree at most $n/2 - 1$:

$$P_{\text{even}}(y) = a_0 + a_2 y + a_4 y^2 + \dots + a_{n-2} y^{n/2 - 1},$$
$$P_{\text{odd}}(y) = a_1 + a_3 y + a_5 y^2 + \dots + a_{n-1} y^{n/2 - 1}.$$

Substituting $y = x^2$ gives the evaluation formula for $x$:

$$P(x) = P_{\text{even}}(x^2) + x \cdot P_{\text{odd}}(x^2).$$

Now substitute $-x$ in place of $x$. Because $(-x)^2 = x^2$, the two inner evaluations are identical, and only the sign between them flips:

$$P(-x) = P_{\text{even}}(x^2) - x \cdot P_{\text{odd}}(x^2).$$

Once you know $P_{\text{even}}(x^2)$ and $P_{\text{odd}}(x^2)$, you get both $P(x)$ and $P(-x)$ with one multiplication, one addition, and one subtraction.

#### Cutting the Problem in Half

Pick $n$ evaluation points arranged in $n/2$ opposite pairs:

$$S = \{x_0, -x_0, x_1, -x_1, \dots, x_{n/2 - 1}, -x_{n/2 - 1}\}.$$

To evaluate $P$ on all $n$ points of $S$, it suffices to evaluate the two smaller polynomials $P_{\text{even}}$ and $P_{\text{odd}}$ on the $n/2$ squared points:

$$S^2 = \{x_0^2, x_1^2, \dots, x_{n/2 - 1}^2\}.$$

Combining those results back into the $n$ values of $P$ takes $O(n)$ operations. This turns one size-$n$ evaluation problem into two size-$n/2$ evaluation problems plus $O(n)$ combine work.

If we could apply this same split recursively to the two subproblems, the total runtime would satisfy

$$T(n) = 2T(n/2) + O(n) = O(n \log n).$$

Doing the split only once is not enough. Two size-$n/2$ subproblems evaluated naively still cost $2 \cdot \Theta\bigl((n/2)^2\bigr) = \Theta(n^2)$—a constant factor of $2$ faster, not asymptotically faster. To reach $O(n \log n)$, the recursion must continue at every level, which requires $S^2$ to also consist of opposite pairs.

#### Why the Recursion Stalls on the Real Line

If the initial points in $S$ are real numbers, the recursion breaks immediately after level one.

For every non-zero real number $x \in \mathbb{R}$, its square is strictly positive: $x^2 > 0$. As a result, all elements of $S^2$ lie on the positive half of the real line (with at most one zero). Two distinct positive numbers can never be negatives of each other.

Squaring destroys the $\pm$ symmetry. At the second level, $P_{\text{even}}$ and $P_{\text{odd}}$ must be evaluated on a set of points that contains no opposite pairs, so the even-odd split can no longer be applied.

#### Concrete Example: Tracing the Failure

Consider the degree-$3$ polynomial

$$P(x) = 1 + 2x + 3x^2 + 4x^3$$

evaluated at $n = 4$ paired real points $x \in \{1, -1, 2, -2\}$.

Splitting $P$ by parity produces two degree-$1$ polynomials:

$$P_{\text{even}}(y) = 1 + 3y, \qquad P_{\text{odd}}(y) = 2 + 4y.$$

The $4$ original points collapse into $2$ squared points:

$$y \in \{1^2, 2^2\} = \{1, 4\}.$$

First, evaluate $P_{\text{even}}$ and $P_{\text{odd}}$ at $y \in \{1, 4\}$:

- At $y = 1$: $P_{\text{even}}(1) = 1 + 3(1) = 4$ and $P_{\text{odd}}(1) = 2 + 4(1) = 6$.
- At $y = 4$: $P_{\text{even}}(4) = 1 + 3(4) = 13$ and $P_{\text{odd}}(4) = 2 + 4(4) = 18$.

Then combine each pair to obtain all four values of $P$:

- $P(1) = 4 + 1 \cdot 6 = 10$
- $P(-1) = 4 - 1 \cdot 6 = -2$
- $P(2) = 13 + 2 \cdot 18 = 49$
- $P(-2) = 13 - 2 \cdot 18 = -23$

The first split worked cleanly, reducing $4$ evaluations of a degree-$3$ polynomial to $2$ evaluations each of two degree-$1$ polynomials.

Now look at the inputs handed to the second level: $y \in \{1, 4\}$. Because $1 \neq -4$, these two points are no longer an opposite pair. You cannot split $P_{\text{even}}(y)$ or $P_{\text{odd}}(y)$ by parity and reuse work between $y = 1$ and $y = 4$. For $n = 4$ the subproblems are already small, so this looks harmless, but for $n = 1024$ the second level receives $512$ strictly positive points with zero $\pm$ pairs—halting the divide-and-conquer after a single step.

To keep the recursion alive past level one, we need a set of $n$ evaluation points whose squares still form opposite pairs, and whose squares of squares still form opposite pairs, all the way down to a single point. That requires numbers whose squares can be negative, which is impossible on the real line.

<!-- PAGE 4 -->

### Keeping the Recursion Alive with $n$-th Roots of Unity

On the real line, squaring destroys opposite pairs because $x^2 \ge 0$ for every real $x$. In the complex plane $\mathbb{C}$, squares can be negative—or point in any direction—which lets us build an evaluation set whose opposite-pair symmetry survives repeated squaring all the way down to a single point.

The exact set that does this is the **$n$-th roots of unity**, where $n$ is a power of two.

#### Defining the $n$-th Roots of Unity

An **$n$-th root of unity** is any complex number $z \in \mathbb{C}$ satisfying

$$z^n = 1.$$

By Euler's formula, $e^{i\theta} = \cos\theta + i\sin\theta$ represents the point on the unit circle $|z| = 1$ at angle $\theta$ radians counterclockwise from the positive real axis. The **principal $n$-th root of unity** is defined as the first point counterclockwise from $1$ that divides the full circle $2\pi$ into $n$ equal arcs:

$$\omega_n = e^{2\pi i / n} = \cos\!\left(\frac{2\pi}{n}\right) + i\sin\!\left(\frac{2\pi}{n}\right).$$

Taking successive powers of $\omega_n$ gives $n$ distinct complex numbers:

$$\omega_n^k = e^{2\pi i k / n}, \qquad k = 0, 1, 2, \dots, n - 1.$$

Every one of these satisfies $(\omega_n^k)^n = e^{2\pi i k} = 1$, and because a degree-$n$ polynomial has at most $n$ roots, these are all the $n$-th roots of unity.

Geometrically, the $n$-th roots of unity are the vertices of a regular $n$-gon inscribed in the unit circle, with $\omega_n^0 = 1$. Multiplying any point by $\omega_n$ rotates it counterclockwise by $\frac{2\pi}{n}$ radians. Raising $\omega_n^k$ to the $n$-th power completes $k$ full revolutions, so exponents wrap around modulo $n$: $\omega_n^{k + n} = \omega_n^k$.

Two simple structural properties of these roots power the entire Fast Fourier Transform.

#### Property 1: The Negation Property

For any even integer $n$ and any integer $k$,

$$\omega_n^{k + n/2} = -\omega_n^k.$$

**Proof.** First compute $\omega_n^{n/2}$:

$$\omega_n^{n/2} = e^{(2\pi i / n)(n/2)} = e^{\pi i} = \cos\pi + i\sin\pi = -1.$$

Multiply both sides by $\omega_n^k$:

$$\omega_n^{k + n/2} = \omega_n^k \cdot \omega_n^{n/2} = -\omega_n^k.$$

Geometrically, adding $n/2$ to the index rotates a point by $\pi$ radians ($180^\circ$), landing on the diametrically opposite vertex of the regular $n$-gon. Therefore, the $n$ roots split cleanly into $n/2$ opposite pairs:

$$\bigl(\omega_n^k,\, \omega_n^{k + n/2}\bigr) = \bigl(\omega_n^k,\, -\omega_n^k\bigr), \qquad k = 0, 1, \dots, \frac{n}{2} - 1.$$

#### Property 2: The Halving Lemma

For any even integer $n$, squaring the $n$-th roots of unity produces the $(n/2)$-th roots of unity, with each $(n/2)$-th root appearing exactly twice.

**Proof.** For any integer $k$, squaring $\omega_n^k$ doubles its angle:

$$(\omega_n^k)^2 = \bigl(e^{2\pi i k / n}\bigr)^2 = e^{2\pi i k / (n/2)} = \omega_{n/2}^k.$$

As $k$ runs over the first half $0, 1, \dots, n/2 - 1$, the values $\omega_{n/2}^k$ trace out all $n/2$ distinct $(n/2)$-th roots of unity.

For the second half $k + n/2$ (with $0 \le k < n/2$), the Negation Property gives

$$\bigl(\omega_n^{k + n/2}\bigr)^2 = (-\omega_n^k)^2 = (\omega_n^k)^2 = \omega_{n/2}^k.$$

Each opposite pair $(\omega_n^k, -\omega_n^k)$ collapses onto the same square $\omega_{n/2}^k$. The set of distinct squares is therefore the exact set of $(n/2)$-th roots of unity.

#### Why the Recursion Never Stalls

Choose $n = 2^m$. At the top level, the $n$-th roots of unity form $n/2$ opposite pairs by the Negation Property. Squaring them for the next recursion level yields the $(n/2)$-th roots of unity by the Halving Lemma.

Because $n/2$ is still a power of two (and even, as long as $n/2 > 1$), the Negation Property applies again at level two, and the Halving Lemma carries the structure to level three. The evaluation set remains closed under squaring at every depth—$n \to n/2 \to n/4 \to \dots \to 1$—so the even-odd split works all the way down to the base case.

#### Concrete Example: Collapsing the $8$-th Roots of Unity

Let $n = 8$. The principal $8$-th root of unity lies at angle $\frac{2\pi}{8} = \frac{\pi}{4}$ ($45^\circ$):

$$\omega_8 = e^{i\pi/4} = \frac{\sqrt{2}}{2} + \frac{\sqrt{2}}{2}i.$$

**Depth 0 ($n = 8$):** The $8$-th roots of unity are

$$\begin{aligned}
\omega_8^0 &= 1, & \omega_8^4 &= -1, \\
\omega_8^1 &= \tfrac{\sqrt{2}}{2}(1 + i), & \omega_8^5 &= -\tfrac{\sqrt{2}}{2}(1 + i), \\
\omega_8^2 &= i, & \omega_8^6 &= -i, \\
\omega_8^3 &= \tfrac{\sqrt{2}}{2}(-1 + i), & \omega_8^7 &= -\tfrac{\sqrt{2}}{2}(-1 + i).
\end{aligned}$$

Each row is an opposite pair $(\omega_8^k, \omega_8^{k+4}) = (\omega_8^k, -\omega_8^k)$.

**Depth 1 ($n = 4$):** Square each opposite pair. Since $(-z)^2 = z^2$, both elements of each row map to the same value:

- $(\pm 1)^2 = 1 = \omega_4^0$
- $\bigl(\pm \tfrac{\sqrt{2}}{2}(1 + i)\bigr)^2 = \tfrac{1}{2}(1 + 2i + i^2) = i = \omega_4^1$
- $(\pm i)^2 = -1 = \omega_4^2$
- $\bigl(\pm \tfrac{\sqrt{2}}{2}(-1 + i)\bigr)^2 = \tfrac{1}{2}(1 - 2i + i^2) = -i = \omega_4^3$

The $8$ points collapse $2$-to-$1$ into the $4$-th roots of unity $\{1, i, -1, -i\}$, which still partition into opposite pairs: $(1, -1)$ and $(i, -i)$.

**Depth 2 ($n = 2$):** Square each pair again:

- $(\pm 1)^2 = 1 = \omega_2^0$
- $(\pm i)^2 = -1 = \omega_2^1$

The $4$ points collapse into the $2$-nd roots of unity $\{1, -1\}$—still an opposite pair.

**Depth 3 ($n = 1$):** Square the final pair:

- $(\pm 1)^2 = 1 = \omega_1^0$

We reach the single $1$-st root of unity $\{1\}$, where evaluating a constant polynomial requires zero work. Every single level preserved exact opposite pairs without breaking the recursion.

<!-- PAGE 5 -->

## The Divide-and-Conquer Engine: Recursive FFT

### The Cooley-Tukey Algorithm and Recurrence

With the even-odd split and the $n$-th roots of unity in place, polynomial evaluation drops from $O(n^2)$ to $O(n \log n)$. The resulting algorithm is the **Cooley-Tukey Fast Fourier Transform**.

#### The Discrete Fourier Transform

Let $n$ be a power of two, and let $P(x) = \sum_{j=0}^{n-1} a_j x^j$ be a polynomial of degree less than $n$, represented by its coefficient vector $a = (a_0, a_1, \dots, a_{n-1})$.

The **Discrete Fourier Transform (DFT)** of $a$ is the point-value vector $y = (y_0, y_1, \dots, y_{n-1})$ obtained by evaluating $P$ at all $n$-th roots of unity:

$$y_k = P(\omega_n^k) = \sum_{j=0}^{n-1} a_j (\omega_n^k)^j, \qquad k = 0, 1, \dots, n - 1.$$

Evaluating each $y_k$ independently takes $O(n^2)$ operations. The FFT computes this exact same vector $y$ in $O(n \log n)$ operations.

#### Deriving the Combine Step

Split $P(x)$ into its even-indexed and odd-indexed polynomials, each of degree less than $n/2$:

$$P(x) = P_{\text{even}}(x^2) + x \cdot P_{\text{odd}}(x^2),$$

where

$$P_{\text{even}}(x) = a_0 + a_2 x + a_4 x^2 + \dots + a_{n-2} x^{n/2 - 1},$$
$$P_{\text{odd}}(x) = a_1 + a_3 x + a_5 x^2 + \dots + a_{n-1} x^{n/2 - 1}.$$

Suppose we recursively compute the size-$(n/2)$ DFTs of $P_{\text{even}}$ and $P_{\text{odd}}$ at the $(n/2)$-th roots of unity:

$$y_k^{\text{even}} = P_{\text{even}}(\omega_{n/2}^k), \qquad y_k^{\text{odd}} = P_{\text{odd}}(\omega_{n/2}^k), \qquad k = 0, 1, \dots, \frac{n}{2} - 1.$$

Now evaluate $P$ at the first half of the $n$-th roots of unity, $\omega_n^k$ for $0 \le k < n/2$. By the Halving Lemma, $(\omega_n^k)^2 = \omega_{n/2}^k$, so:

$$y_k = P(\omega_n^k) = P_{\text{even}}\bigl((\omega_n^k)^2\bigr) + \omega_n^k \cdot P_{\text{odd}}\bigl((\omega_n^k)^2\bigr) = y_k^{\text{even}} + \omega_n^k \cdot y_k^{\text{odd}}.$$

For the second half, $\omega_n^{k + n/2}$ with $0 \le k < n/2$, the Negation Property gives $\omega_n^{k + n/2} = -\omega_n^k$, and the Halving Lemma again gives $(\omega_n^{k + n/2})^2 = \omega_{n/2}^k$. Substituting both gives:

$$y_{k + n/2} = P(\omega_n^{k + n/2}) = P_{\text{even}}(\omega_{n/2}^k) - \omega_n^k \cdot P_{\text{odd}}(\omega_{n/2}^k) = y_k^{\text{even}} - \omega_n^k \cdot y_k^{\text{odd}}.$$

Each index $k \in \{0, \dots, n/2 - 1\}$ produces two outputs—$y_k$ and $y_{k + n/2}$—using a single product $\omega_n^k \cdot y_k^{\text{odd}}$. The multipliers $\omega_n^k$ are called **twiddle factors**.

When $n = 1$, $P(x) = a_0$ is a constant polynomial and $\omega_1^0 = 1$, so the base case simply returns $[a_0]$.

#### The Recursive Algorithm

```text
function FFT(a):
    n = length(a)                  // n is a power of 2
    if n == 1:
        return [a[0]]

    a_even = [a[0], a[2], ..., a[n - 2]]
    a_odd  = [a[1], a[3], ..., a[n - 1]]

    y_even = FFT(a_even)           // DFT at (n/2)-th roots of unity
    y_odd  = FFT(a_odd)            // DFT at (n/2)-th roots of unity

    w_n = exp(2 * pi * i / n)
    w = 1
    y = array of length n

    for k = 0 to n/2 - 1:
        t = w * y_odd[k]
        y[k]       = y_even[k] + t
        y[k + n/2] = y_even[k] - t
        w = w * w_n

    return y
```

#### Runtime Recurrence

At each call of size $n > 1$:

- Partitioning $a$ into $a_{\text{even}}$ and $a_{\text{odd}}$ takes $O(n)$ time.
- Two recursive calls run on inputs of size $n/2$, costing $2T(n/2)$.
- The combine loop runs $n/2$ iterations with $O(1)$ arithmetic per iteration, costing $O(n)$.

This gives the recurrence

$$T(n) = 2T(n/2) + O(n), \qquad T(1) = O(1).$$

The recursion tree has $\log_2 n$ levels, and the work sums to $O(n)$ across every level (equivalently, Case 2 of the Master Theorem applies). The total runtime is

$$T(n) = O(n \log n).$$

#### Why Inputs Are Zero-Padded to a Power of Two

When multiplying two polynomials $A(x)$ and $B(x)$, two constraints govern the transform size $n$:

1. **Degree bound:** The product $C(x) = A(x)B(x)$ has degree $\deg(A) + \deg(B)$ and therefore $\deg(A) + \deg(B) + 1$ coefficients. Uniquely determining $C(x)$ in point-value form requires evaluating at strictly more than $\deg(A) + \deg(B)$ distinct points.
2. **Clean halving:** Cooley-Tukey halves $n$ at every level down to $1$, which requires $n$ to be a power of two.

To satisfy both constraints at once, we choose the smallest power of two $n = 2^m$ strictly greater than $\deg(A) + \deg(B)$ (that is, $n \ge \deg(A) + \deg(B) + 1$), and append zero coefficients to both $A$ and $B$ until each has length $n$.

Trailing zeros do not change either polynomial since $0 \cdot x^j = 0$. Nor do they hurt asymptotic complexity: the smallest power of two above $L = \deg(A) + \deg(B) + 1$ satisfies $n < 2L$, so padding at most doubles the required size.

#### Concrete Trace: $P(x) = 1 + 2x + 3x^2 + 4x^3$ with $n = 4$

Let $a = [1, 2, 3, 4]$ and $n = 4$. The principal $4$-th root of unity is $\omega_4 = e^{2\pi i / 4} = i$.

**Level 0 (Split $n = 4 \to n = 2$):**
Partition $a = [1, 2, 3, 4]$ by index parity:

- $a_{\text{even}} = [1, 3]$, corresponding to $P_{\text{even}}(x) = 1 + 3x$.
- $a_{\text{odd}} = [2, 4]$, corresponding to $P_{\text{odd}}(x) = 2 + 4x$.

Both recursive calls run with $n = 2$ and $\omega_2 = e^{2\pi i / 2} = -1$.

**Level 1 (Left branch: `FFT([1, 3])`):**
Split into base cases `[1]` and `[3]`, which return `[1]` and `[3]`. Combine for $k = 0$ using $\omega_2^0 = 1$:

$$t = 1 \cdot 3 = 3,$$
$$y_0^{\text{even}} = 1 + 3 = 4, \qquad y_1^{\text{even}} = 1 - 3 = -2.$$

Left branch returns $y^{\text{even}} = (4, -2)$.

**Level 1 (Right branch: `FFT([2, 4])`):**
Split into base cases `[2]` and `[4]`, which return `[2]` and `[4]`. Combine for $k = 0$ using $\omega_2^0 = 1$:

$$t = 1 \cdot 4 = 4,$$
$$y_0^{\text{odd}} = 2 + 4 = 6, \qquad y_1^{\text{odd}} = 2 - 4 = -2.$$

Right branch returns $y^{\text{odd}} = (6, -2)$.

**Level 0 (Combine at $n = 4$ with $\omega_4 = i$):**
Run the combine loop for $k \in \{0, 1\}$:

- For $k = 0$ ($\omega_4^0 = 1$):
  $$t = 1 \cdot y_0^{\text{odd}} = 6,$$
  $$y_0 = y_0^{\text{even}} + t = 4 + 6 = 10, \qquad y_2 = y_0^{\text{even}} - t = 4 - 6 = -2.$$

- For $k = 1$ ($\omega_4^1 = i$):
  $$t = i \cdot y_1^{\text{odd}} = i \cdot (-2) = -2i,$$
  $$y_1 = y_1^{\text{even}} + t = -2 + (-2i) = -2 - 2i, \qquad y_3 = y_1^{\text{even}} - t = -2 - (-2i) = -2 + 2i.$$

Collecting $(y_0, y_1, y_2, y_3)$ yields the DFT vector:

$$y = (10,\; -2 - 2i,\; -2,\; -2 + 2i).$$

Checking directly against $P(x) = 1 + 2x + 3x^2 + 4x^3$ confirms every entry:

- $P(1) = 1 + 2 + 3 + 4 = 10$
- $P(i) = 1 + 2i - 3 - 4i = -2 - 2i$
- $P(-1) = 1 - 2 + 3 - 4 = -2$
- $P(-i) = 1 - 2i - 3 + 4i = -2 + 2i$

<!-- PAGE 6 -->

## Inversion Without Magic: The Inverse FFT

### The DFT as a Vandermonde Matrix

The Cooley-Tukey FFT evaluates a polynomial at all $n$-th roots of unity in $O(n \log n)$ time. To finish polynomial multiplication, we also need the reverse direction: **interpolation**, which recovers the coefficient vector $a$ from the point-value vector $y$.

Writing the Discrete Fourier Transform as a matrix-vector product turns interpolation into standard linear algebra.

#### Evaluation as a Linear Map

Let $P(x) = \sum_{k=0}^{n-1} a_k x^k$ be a polynomial of degree less than $n$. For any fixed set of $n$ evaluation points $x_0, x_1, \dots, x_{n-1}$, each output $y_j = P(x_j)$ is a linear combination of the coefficients $a_0, a_1, \dots, a_{n-1}$:

$$y_j = a_0 + a_1 x_j + a_2 x_j^2 + \dots + a_{n-1} x_j^{n-1} = \sum_{k=0}^{n-1} x_j^k a_k.$$

Stacking these $n$ equations together gives the matrix equation $y = V a$:

$$\begin{pmatrix} y_0 \\ y_1 \\ y_2 \\ \vdots \\ y_{n-1} \end{pmatrix} = \begin{pmatrix} 1 & x_0 & x_0^2 & \cdots & x_0^{n-1} \\ 1 & x_1 & x_1^2 & \cdots & x_1^{n-1} \\ 1 & x_2 & x_2^2 & \cdots & x_2^{n-1} \\ \vdots & \vdots & \vdots & \ddots & \vdots \\ 1 & x_{n-1} & x_{n-1}^2 & \cdots & x_{n-1}^{n-1} \end{pmatrix} \begin{pmatrix} a_0 \\ a_1 \\ a_2 \\ \vdots \\ a_{n-1} \end{pmatrix}.$$

A matrix whose rows are powers $1, x_j, x_j^2, \dots, x_j^{n-1}$ of the evaluation points is called a **Vandermonde matrix**.

#### The DFT Matrix $V_n$

In the DFT, the evaluation points are the $n$-th roots of unity, $x_j = \omega_n^j$ for $j = 0, 1, \dots, n - 1$. Substituting $x_j = \omega_n^j$ defines the $n \times n$ **DFT Vandermonde matrix** $V_n$, whose entry in row $j$ and column $k$ (with $0$-based indexing) is

$$(V_n)_{j, k} = (\omega_n^j)^k = \omega_n^{jk}.$$

Written out explicitly, $y = V_n a$ is

$$\begin{pmatrix} y_0 \\ y_1 \\ y_2 \\ \vdots \\ y_{n-1} \end{pmatrix} = \begin{pmatrix} 1 & 1 & 1 & \cdots & 1 \\ 1 & \omega_n & \omega_n^2 & \cdots & \omega_n^{n-1} \\ 1 & \omega_n^2 & \omega_n^4 & \cdots & \omega_n^{2(n-1)} \\ \vdots & \vdots & \vdots & \ddots & \vdots \\ 1 & \omega_n^{n-1} & \omega_n^{2(n-1)} & \cdots & \omega_n^{(n-1)^2} \end{pmatrix} \begin{pmatrix} a_0 \\ a_1 \\ a_2 \\ \vdots \\ a_{n-1} \end{pmatrix}.$$

From this viewpoint, the Cooley-Tukey FFT is a structured $O(n \log n)$ algorithm for computing the matrix-vector product $V_n a$, whereas naive matrix multiplication costs $O(n^2)$. Notice also that $V_n$ is symmetric: $(V_n)_{j, k} = \omega_n^{jk} = (V_n)_{k, j}$.

#### Reducing Interpolation to Matrix Inversion

A Vandermonde matrix built from $n$ evaluation points has determinant

$$\det(V) = \prod_{0 \le r < s < n} (x_s - x_r).$$

Because the $n$-th roots of unity $1, \omega_n, \omega_n^2, \dots, \omega_n^{n-1}$ are all distinct, every factor in this product is nonzero, so $\det(V_n) \neq 0$. This is the linear-algebraic counterpart of polynomial uniqueness: a polynomial of degree less than $n$ is uniquely determined by its values at $n$ distinct points.

Since $V_n$ is invertible, the inverse map—the **Inverse Discrete Fourier Transform (IDFT)**—is simply multiplication by the inverse matrix:

$$a = V_n^{-1} y.$$

Expressing evaluation in matrix form strips away the mystery from interpolation. We do not need a separate interpolation method like Lagrange's formula; inverting the DFT reduces entirely to finding $V_n^{-1}$.

#### Concrete Example: $V_4$ Applied to $(1, 2, 3, 4)^T$

Take $n = 4$ with principal $4$-th root of unity $\omega_4 = i$. Using $(V_4)_{j, k} = i^{jk}$ and the cycle $i^0 = 1$, $i^1 = i$, $i^2 = -1$, $i^3 = -i$ (with $i^4 = 1$):

$$V_4 = \begin{pmatrix} i^0 & i^0 & i^0 & i^0 \\ i^0 & i^1 & i^2 & i^3 \\ i^0 & i^2 & i^4 & i^6 \\ i^0 & i^3 & i^6 & i^9 \end{pmatrix} = \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & i & -1 & -i \\ 1 & -1 & 1 & -1 \\ 1 & -i & -1 & i \end{pmatrix}.$$

Multiplying $V_4$ by the coefficient vector $a = (1, 2, 3, 4)^T$ of $P(x) = 1 + 2x + 3x^2 + 4x^3$ gives

$$V_4 a = \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & i & -1 & -i \\ 1 & -1 & 1 & -1 \\ 1 & -i & -1 & i \end{pmatrix} \begin{pmatrix} 1 \\ 2 \\ 3 \\ 4 \end{pmatrix} = \begin{pmatrix} 1(1) + 1(2) + 1(3) + 1(4) \\ 1(1) + i(2) + (-1)(3) + (-i)(4) \\ 1(1) + (-1)(2) + 1(3) + (-1)(4) \\ 1(1) + (-i)(2) + (-1)(3) + i(4) \end{pmatrix} = \begin{pmatrix} 10 \\ -2 - 2i \\ -2 \\ -2 + 2i \end{pmatrix}.$$

This reproduces the exact DFT vector $(10,\; -2 - 2i,\; -2,\; -2 + 2i)^T$ computed by the recursive FFT in the previous section. Recovering $(1, 2, 3, 4)^T$ from this vector is now a matter of computing $V_4^{-1}$.

<!-- PAGE 7 -->

### Orthogonality and Why Inverse FFT Is the Same Algorithm

The inverse of the DFT Vandermonde matrix $V_n$ has a remarkably clean form:

$$V_n^{-1} = \frac{1}{n} \overline{V_n},$$

where $\overline{V_n}$ is the entrywise complex conjugate of $V_n$. Because $\omega_n = e^{2\pi i / n}$ lies on the unit circle, its complex conjugate is its reciprocal:

$$\overline{\omega_n} = e^{-2\pi i / n} = \omega_n^{-1}.$$

The $(j, k)$ entry of $\overline{V_n}$ is therefore $\omega_n^{-jk}$. In other words, $\overline{V_n}$ is just the Vandermonde matrix built from $\omega_n^{-1}$ instead of $\omega_n$. Interpolation does not need a separate algorithm—it runs the exact same FFT with reversed rotation and a final division by $n$.

#### Proving $V_n \overline{V_n} = n I_n$

To prove $V_n^{-1} = \frac{1}{n} \overline{V_n}$, we show that $V_n \overline{V_n} = n I_n$, where $I_n$ is the $n \times n$ identity matrix.

Compute entry $(j, k)$ of the product $V_n \overline{V_n}$ by multiplying row $j$ of $V_n$ against column $k$ of $\overline{V_n}$:

$$(V_n \overline{V_n})_{j, k} = \sum_{m=0}^{n-1} (V_n)_{j, m} (\overline{V_n})_{m, k} = \sum_{m=0}^{n-1} \omega_n^{jm} \omega_n^{-mk} = \sum_{m=0}^{n-1} \omega_n^{(j - k)m}.$$

This is a finite geometric series with ratio $r = \omega_n^{j - k}$. Split into two cases:

- **Diagonal entries ($j = k$):** Here $j - k = 0$, so every term is $\omega_n^0 = 1$. Summing $n$ ones gives

$$(V_n \overline{V_n})_{j, j} = \sum_{m=0}^{n-1} 1 = n.$$

- **Off-diagonal entries ($j \neq k$):** Since $0 \le j, k < n$ and $j \neq k$, the difference $d = j - k$ satisfies $0 < |d| < n$. In particular, $d$ is not a multiple of $n$, so $r = \omega_n^d \neq 1$. By the geometric series formula,

$$(V_n \overline{V_n})_{j, k} = \sum_{m=0}^{n-1} r^m = \frac{r^n - 1}{r - 1} = \frac{(\omega_n^d)^n - 1}{\omega_n^d - 1} = \frac{(\omega_n^n)^d - 1}{\omega_n^d - 1} = \frac{1^d - 1}{\omega_n^d - 1} = 0.$$

Every diagonal entry is $n$ and every off-diagonal entry is $0$, so $V_n \overline{V_n} = n I_n$. Dividing both sides by $n$ gives $V_n^{-1} = \frac{1}{n} \overline{V_n}$.

#### Why Off-Diagonal Entries Vanish: Orthogonality

Geometrically, as $m$ runs from $0$ to $n - 1$, the terms $\omega_n^{dm}$ step around the unit circle by a fixed nonzero angle $\frac{2\pi d}{n}$. They land evenly spaced around the circle—possibly looping around multiple times, hitting each visited root the same number of times. Because these unit vectors are perfectly balanced around the origin, their sum cancels to $0$.

In linear-algebra terms, the rows of $V_n$ are **mutually orthogonal** under the standard complex inner product $\langle u, v \rangle = \sum_{m=0}^{n-1} u_m \overline{v_m}$. Because $V_n$ is symmetric, its conjugate transpose is $V_n^* = \overline{V_n}^T = \overline{V_n}$. The identity $V_n V_n^* = n I_n$ says that every row has squared norm $n$ and any two distinct rows have inner product $0$. Scaling $V_n$ by $\frac{1}{\sqrt{n}}$ produces a unitary matrix—a rigid rotation in $\mathbb{C}^n$ whose inverse is simply its conjugate transpose.

#### Verifying Orthogonality on $V_4$

For $n = 4$ with $\omega_4 = i$, we have $\omega_4^{-1} = -i$. Conjugating every entry of $V_4$ gives

$$\overline{V_4} = \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & -i & -1 & i \\ 1 & -1 & 1 & -1 \\ 1 & i & -1 & -i \end{pmatrix}.$$

Check row $1$ of $V_4$, which is $(1,\; i,\; -1,\; -i)$, against columns $1$ and $2$ of $\overline{V_4}$:

- **Row $1$ $\times$ Column $1$ ($j = k = 1$):**

$$(1)(1) + (i)(-i) + (-1)(-1) + (-i)(i) = 1 + 1 + 1 + 1 = 4.$$

Each entry multiplies its own conjugate to yield $|z|^2 = 1$, summing to $n = 4$.

- **Row $1$ $\times$ Column $2$ ($j = 1,\; k = 2$):**

$$(1)(1) + (i)(-1) + (-1)(1) + (-i)(-1) = 1 - i - 1 + i = 0.$$

Here $d = 1 - 2 = -1$, so the four terms are the powers of $-i$—unit vectors pointing east, south, west, and north—which cancel cleanly to $0$.

#### Recovering the Coefficients of $P(x)$

Apply $a = \frac{1}{4} \overline{V_4} y$ to the DFT vector $y = (10,\; -2 - 2i,\; -2,\; -2 + 2i)^T$ from the previous section:

$$\overline{V_4} y = \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & -i & -1 & i \\ 1 & -1 & 1 & -1 \\ 1 & i & -1 & -i \end{pmatrix} \begin{pmatrix} 10 \\ -2 - 2i \\ -2 \\ -2 + 2i \end{pmatrix}.$$

Evaluating each row:

- **Row $0$:** $10 + (-2 - 2i) + (-2) + (-2 + 2i) = 4$.
- **Row $1$:** $10 + (-i)(-2 - 2i) + (-1)(-2) + i(-2 + 2i) = 10 + (-2 + 2i) + 2 + (-2 - 2i) = 8$.
- **Row $2$:** $10 + (-1)(-2 - 2i) + (-2) + (-1)(-2 + 2i) = 10 + (2 + 2i) - 2 + (2 - 2i) = 12$.
- **Row $3$:** $10 + i(-2 - 2i) + (-1)(-2) + (-i)(-2 + 2i) = 10 + (2 - 2i) + 2 + (2 + 2i) = 16$.

Dividing by $n = 4$ recovers the exact coefficient vector of $P(x) = 1 + 2x + 3x^2 + 4x^3$:

$$a = \frac{1}{4} \begin{pmatrix} 4 \\ 8 \\ 12 \\ 16 \end{pmatrix} = \begin{pmatrix} 1 \\ 2 \\ 3 \\ 4 \end{pmatrix}.$$

#### Why Inverse FFT Is the Exact Same Algorithm

Writing out the $k$-th component of $a = \frac{1}{n} \overline{V_n} y$ gives

$$a_k = \frac{1}{n} \sum_{j=0}^{n-1} y_j (\omega_n^{-1})^{kj}.$$

Compare this with the forward DFT, $y_k = \sum_{j=0}^{n-1} a_j (\omega_n)^{kj}$. Aside from the final factor of $\frac{1}{n}$, the inverse transform simply evaluates the polynomial $Q(x) = \sum_{j=0}^{n-1} y_j x^j$ at the powers of $\omega_n^{-1}$.

Crucially, $\omega_n^{-1}$ satisfies both structural properties that power Cooley-Tukey:

1. **Negation Property:** $(\omega_n^{-1})^{k + n/2} = (\omega_n^{-1})^k \cdot \omega_n^{-n/2} = -(\omega_n^{-1})^k$, because $\omega_n^{-n/2} = -1$.
2. **Halving Lemma:** Squaring the $n$ powers of $\omega_n^{-1}$ produces the $(n/2)$-th roots of unity (generated by $\omega_{n/2}^{-1}$), each twice.

Stepping clockwise around the unit circle obeys the exact same symmetry as stepping counterclockwise. To run the Inverse FFT, you call the exact same $O(n \log n)$ FFT routine with $\omega_n^{-1} = e^{-2\pi i / n}$ in place of $\omega_n = e^{2\pi i / n}$, then divide every element of the output by $n$.

That completes the $O(n \log n)$ polynomial multiplication pipeline: two forward FFTs to evaluate $A$ and $B$, one $O(n)$ pointwise product, and one inverse FFT to recover the product's coefficients.

<!-- PAGE 8 -->

## From Recursion to Metal: Iterative FFT

### Unrolling Recursion into Bit-Reversal Permutation

The recursive Cooley-Tukey FFT achieves $O(n \log n)$ arithmetic operations, but its memory behavior is costly. Every recursive call allocates two new half-sized arrays for the even and odd terms, copies elements into them, and pushes a new stack frame. Across $\log_2 n$ levels, that creates $O(n \log n)$ heap copies and scatters memory accesses across the heap.

We can eliminate the recursion and the temporary arrays by working **bottom-up**. Instead of splitting the input top-down and merging on the way back up, we pre-arrange the input array into the exact order the elements occupy at the **leaves** of the recursion tree. Once the array is in leaf order, every combine step operates directly on adjacent blocks in memory.

That leaf order has a simple closed form: the element originally at index $i$ lands at index $\operatorname{rev}(i)$, obtained by reversing the $\log_2 n$ bits of $i$.

#### Why Even/Odd Splits Reverse Binary Digits

Let $n = 2^L$ (so $L = \log_2 n$), and write any index $i \in \{0, 1, \dots, n - 1\}$ in $L$-bit binary:

$$i = (b_{L-1} b_{L-2} \dots b_1 b_0)_2.$$

Trace where index $i$ goes as we walk down the recursion tree:

1. **Level 1:** We send even indices to the left half and odd indices to the right half. An index is even when its least significant bit $b_0 = 0$ and odd when $b_0 = 1$. So $b_0$ decides whether $i$ enters the left ($0$) or right ($1$) branch at the root.
2. **Level 2:** Within each half, the elements are re-indexed by dropping $b_0$ (dividing by $2$, or right-shifting by $1$). The new least significant bit is $b_1$. Splitting by parity again sends $i$ left if $b_1 = 0$ and right if $b_1 = 1$.
3. **General level $k$:** The bit $b_{k-1}$ chooses the left ($0$) or right ($1$) branch at depth $k - 1$.

In a complete binary tree of height $L$, the 0-based leaf position reached by a root-to-leaf sequence of left/right choices $(c_{L-1}, c_{L-2}, \dots, c_0)$ is the binary number $(c_{L-1} c_{L-2} \dots c_0)_2$. Because our top-to-bottom branch choices are $(b_0, b_1, \dots, b_{L-1})$, index $i$ lands at leaf position

$$\operatorname{rev}(i) = (b_0 b_1 \dots b_{L-2} b_{L-1})_2.$$

Repeatedly partitioning by parity is equivalent to sorting indices by their **least significant bit first** instead of their most significant bit first. That directly mirrors reversing the binary representation.

Notice also that bit-reversal is an **involution**: reversing the bits twice restores the original number, so $\operatorname{rev}(\operatorname{rev}(i)) = i$. As a result, permuting an array into bit-reversed order requires no extra copy of the array—only in-place swaps between $a[i]$ and $a[\operatorname{rev}(i)]$ for every index satisfying $i < \operatorname{rev}(i)$.

#### Tracing $n = 8$ Through Three Split Levels

Take $n = 8$ ($L = 3$) with initial indices `[0, 1, 2, 3, 4, 5, 6, 7]`:

- **Level 0 (start):** `[0, 1, 2, 3, 4, 5, 6, 7]`
- **Level 1 (split by $b_0$):** `[0, 2, 4, 6]` | `[1, 3, 5, 7]`
- **Level 2 (split each half by $b_1$):** `[0, 4]` | `[2, 6]` | `[1, 5]` | `[3, 7]`
- **Level 3 (split each pair by $b_2$):** `[0]` | `[4]` | `[2]` | `[6]` | `[1]` | `[5]` | `[3]` | `[7]`

Reading the leaves from left to right gives `[0, 4, 2, 6, 1, 5, 3, 7]`. Comparing each index with its 3-bit reversal confirms the exact match:

| Original $i$ | Binary ($b_2 b_1 b_0$) | Reversed ($b_0 b_1 b_2$) | Leaf position $\operatorname{rev}(i)$ |
| :---: | :---: | :---: | :---: |
| 0 | `000` | `000` | 0 |
| 1 | `001` | `100` | 4 |
| 2 | `010` | `010` | 2 |
| 3 | `011` | `110` | 6 |
| 4 | `100` | `001` | 1 |
| 5 | `101` | `101` | 5 |
| 6 | `110` | `011` | 3 |
| 7 | `111` | `111` | 7 |

Palindromic bit patterns stay put: $0\;(000_2)$, $2\;(010_2)$, $5\;(101_2)$, and $7\;(111_2)$ are fixed points. The entire permutation reduces to just two swaps:

$$1\;(001_2) \leftrightarrow 4\;(100_2) \qquad \text{and} \qquad 3\;(011_2) \leftrightarrow 6\;(110_2).$$

#### Computing the Bit-Reversal Table in $O(n)$ Time

Reversing each index bit by bit takes $O(n \log n)$ operations, but a single dynamic-programming recurrence builds the entire `rev` table in $O(n)$ time:

$$\operatorname{rev}[0] = 0, \qquad \operatorname{rev}[i] = (\operatorname{rev}[i \gg 1] \gg 1) \mid ((i \mathbin{\&} 1) \ll (L - 1)).$$

Why this holds: write $i = (b_{L-1} \dots b_1 b_0)_2$. For any $i > 0$, shifting right gives $i \gg 1 = (0\, b_{L-1} \dots b_1)_2 < i$, so its reversal is already known:

$$\operatorname{rev}[i \gg 1] = (b_1 \dots b_{L-1}\, 0)_2.$$

Shifting that value right by $1$ drops the trailing zero and places the reversed upper bits into their final positions:

$$\operatorname{rev}[i \gg 1] \gg 1 = (0\, b_1 \dots b_{L-1})_2.$$

Meanwhile, isolating the lowest bit of $i$ and shifting it to bit position $L - 1$ places $b_0$ at the top:

$$(i \mathbin{\&} 1) \ll (L - 1) = (b_0\, 0 \dots 0)_2.$$

Combining the two halves with bitwise OR produces $(b_0 b_1 \dots b_{L-1})_2 = \operatorname{rev}[i]$.

Check this on $i = 3 = 011_2$ with $L = 3$:

- $i \gg 1 = 1 = 001_2$, with $\operatorname{rev}[1] = 4 = 100_2$.
- $\operatorname{rev}[1] \gg 1 = 010_2 = 2$.
- $(3 \mathbin{\&} 1) \ll 2 = 1 \ll 2 = 100_2 = 4$.
- $\operatorname{rev}[3] = 010_2 \mid 100_2 = 110_2 = 6$.

In code, computing `rev` and permuting the array in place takes only a few lines:

```rust
fn bit_reverse_permute<T>(a: &mut [T]) {
    let n = a.len();
    debug_assert!(n.is_power_of_two());
    if n <= 1 {
        return;
    }

    let log_n = n.trailing_zeros();
    let mut rev = vec![0usize; n];
    for i in 1..n {
        rev[i] = (rev[i >> 1] >> 1) | ((i & 1) << (log_n - 1));
    }
    for i in 0..n {
        if i < rev[i] {
            a.swap(i, rev[i]);
        }
    }
}
```

The guard `if i < rev[i]` ensures each mismatched pair is swapped once; omitting it would swap every pair twice and leave the array unchanged. With the input now laid out in exact leaf order, the remaining combine stages of FFT can run bottom-up directly inside `a`.

<!-- PAGE 9 -->

### In-Place Butterflies and Floating-Point Precision Limits

After `bit_reverse_permute(a)`, every single element `a[i]` is already the 1-point DFT of its leaf subproblem. Instead of recursing downward, we now run the Cooley-Tukey combine step **bottom-up** across $\log_2 n$ stages of sizes $\text{len} = 2, 4, 8, \dots, n$.

#### The Three-Loop Structure and In-Place Butterfly

At stage size $\text{len}$ (with $\text{half} = \text{len} / 2$), the array consists of $n / \text{len}$ contiguous blocks of length $\text{len}$. Inside the block starting at `start`, the left half `a[start .. start + half]` already holds the DFT of the even terms, and the right half `a[start + half .. start + len]` already holds the DFT of the odd terms.

To merge them into a single length-$\text{len}$ DFT, we pair each offset $j \in \{0, \dots, \text{half} - 1\}$ with its partner $\text{half}$ slots ahead and apply the **butterfly update**:

$$(u, v) \leftarrow (u + w \cdot v,\; u - w \cdot v),$$

where $u = a[\text{start} + j]$, $v = a[\text{start} + j + \text{half}]$, and $w = \omega_{\text{len}}^j = e^{2\pi i j / \text{len}}$ is the **twiddle factor** (or $e^{-2\pi i j / \text{len}}$ for the inverse FFT).

The operation gets its name from its data-flow diagram: reading two slots and crossing them into two overwritten outputs forms an X-shape like butterfly wings. Because each index in a stage participates in exactly one pair, we can overwrite `a[start + j]` and `a[start + j + half]` directly in place using just two scalar scratch variables (`u` and `v`). No temporary even/odd split arrays are ever allocated.

This gives a clean **three-loop iterative structure**:

1. **Outer loop (`len = 2, 4, ..., n`):** advances through the $\log_2 n$ merge stages.
2. **Middle loop (`start = 0, len, 2 * len, ...`):** steps across independent blocks of size `len`.
3. **Inner loop (`j = 0 .. len / 2`):** executes the butterflies across each half-block.

Cache locality is strong throughout. Early stages (`len = 2, 4, 8, ...`) touch tiny contiguous blocks that stay hot in L1 cache. Later stages sweep linearly through `a[start .. start + half]` and `a[start + half .. start + len]` with stride 1, matching hardware prefetching.

#### Stepping Through Both Stages on `[1, 3, 2, 4]`

Take $P(x) = 1 + 2x + 3x^2 + 4x^3$ with $n = 4$. Swapping indices `1` (`01`) and `2` (`10`) during bit-reversal produces the starting array `[1, 3, 2, 4]`.

**Stage 1 (`len = 2`, `half = 1`, $\omega_2 = e^{\pi i} = -1$):**

There are two blocks, starting at `start = 0` and `start = 2`. In each block, only `j = 0` runs, with $w = \omega_2^0 = 1$.

- Block `start = 0`, `j = 0`: $u = a[0] = 1$, $v = a[1] = 3$.
  - $a[0] \leftarrow 1 + 1 \cdot 3 = 4$
  - $a[1] \leftarrow 1 - 1 \cdot 3 = -2$
- Block `start = 2`, `j = 0`: $u = a[2] = 2$, $v = a[3] = 4$.
  - $a[2] \leftarrow 2 + 1 \cdot 4 = 6$
  - $a[3] \leftarrow 2 - 1 \cdot 4 = -2$

Array after Stage 1: `[4, -2, 6, -2]`. The left half `[4, -2]` is the DFT of $P_{\text{even}}(y) = 1 + 3y$, and the right half `[6, -2]` is the DFT of $P_{\text{odd}}(y) = 2 + 4y$.

**Stage 2 (`len = 4`, `half = 2`, $\omega_4 = e^{\pi i / 2} = i$):**

There is one block at `start = 0`, with `j = 0` and `j = 1`.

- `j = 0` ($w = \omega_4^0 = 1$): $u = a[0] = 4$, $v = a[2] = 6$.
  - $a[0] \leftarrow 4 + 1 \cdot 6 = 10$
  - $a[2] \leftarrow 4 - 1 \cdot 6 = -2$
- `j = 1` ($w = \omega_4^1 = i$): $u = a[1] = -2$, $v = a[3] = -2$, so $w \cdot v = -2i$.
  - $a[1] \leftarrow -2 + (-2i) = -2 - 2i$
  - $a[3] \leftarrow -2 - (-2i) = -2 + 2i$

Final array: `[10, -2 - 2i, -2, -2 + 2i]`, matching the DFT computed earlier without a single recursive call or extra array copy.

#### Preventing Twiddle-Factor Rounding Drift

A tempting shortcut inside the inner loop is to set `w = 1` before the `j` loop and update `w = w * w_len` on each iteration, where `w_len = e^(±2πi / len)`. Avoid this for large $n$.

Every floating-point complex multiplication introduces a small rounding error. Chaining `w = w * w_len` up to $n / 2$ times compounds those errors: for $n = 2^{20}$, half a million sequential multiplications cause `w` to drift in both phase and magnitude ($|w| \neq 1$).

The clean fix is to **precompute** the $n / 2$ roots of unity directly from `cos` and `sin`:

$$\text{roots}[k] = \cos\!\left(\pm \frac{2\pi k}{n}\right) + i \sin\!\left(\pm \frac{2\pi k}{n}\right), \qquad k = 0, 1, \dots, \frac{n}{2} - 1.$$

Because $\omega_{\text{len}}^j = \omega_n^{j \cdot (n / \text{len})}$, stage `len` simply reads `roots[j * step]` with `step = n / len`. Every twiddle factor is accurate to roughly $1$ ULP (unit in the last place), we pay for only $n / 2$ trigonometric evaluations instead of $O(n \log n)$, and at the largest stages `step` is $1$ or $2$, keeping reads sequential.

Assuming a standard `Complex` type with `re`, `im`, `+`, `-`, and `*` (such as `num_complex::Complex64` or a minimal struct), the complete iterative FFT is:

```rust
use std::f64::consts::PI;

fn fft(a: &mut [Complex], invert: bool) {
    let n = a.len();
    debug_assert!(n.is_power_of_two());
    bit_reverse_permute(a);

    let sign = if invert { -1.0 } else { 1.0 };
    let roots: Vec<Complex> = (0..n / 2)
        .map(|k| {
            let angle = sign * 2.0 * PI * (k as f64) / (n as f64);
            Complex { re: angle.cos(), im: angle.sin() }
        })
        .collect();

    let mut len = 2;
    while len <= n {
        let half = len / 2;
        let step = n / len;
        for start in (0..n).step_by(len) {
            for j in 0..half {
                let w = roots[j * step];
                let u = a[start + j];
                let v = a[start + j + half] * w;
                a[start + j] = u + v;
                a[start + j + half] = u - v;
            }
        }
        len <<= 1;
    }

    if invert {
        let inv_n = 1.0 / (n as f64);
        for x in a.iter_mut() {
            x.re *= inv_n;
            x.im *= inv_n;
        }
    }
}
```

In a polynomial multiplication, `roots` can even be computed once and reused (conjugating `im` for the inverse pass).

#### Floating-Point Precision Limits

When multiplying integer polynomials with `f64` FFT, we round each real output `a[k].re.round()` back to an integer. That works only if the absolute floating-point error in every coefficient stays strictly below $0.5$.

An IEEE 754 `f64` has **53 bits of significand** (52 stored fraction bits plus 1 implicit leading bit). That sets a hard ceiling on exact integers:

- Every integer in $[-2^{53},\, 2^{53}]$ is represented exactly, where $2^{53} = 9{,}007{,}199{,}254{,}740{,}992 \approx 9.01 \times 10^{15}$.
- For any number in $[2^e, 2^{e+1})$ with $e \ge 53$, the spacing between consecutive `f64` values is $\operatorname{ULP} = 2^{e - 52} \ge 2$, so not even every integer can be stored.

Suppose we convolve two polynomials of degree $d$ with non-negative integer coefficients bounded by $M$, using FFT length $n$. Each output coefficient $c_k = \sum_{i+j=k} a_i b_j$ is at most $(d + 1) M^2 \le n M^2$. For rounding to succeed, the output must fit below $2^{53}$ with room to spare for the rounding errors accumulated across $\log_2 n$ stages of forward and inverse butterflies. That yields the practical ceiling:

$$n M^2 < 2^{53} \approx 9 \times 10^{15}$$

(in practice, keeping $n M^2 \lesssim 10^{15}$ gives safe margin against accumulated butterfly error).

#### Exact Breakdown: Degree-$10^5$ Polynomials with Coefficients Around $10^6$

Consider multiplying two polynomials of degree $d = 10^5$ whose coefficients are integers around $M = 10^6$. The product has degree $2 \times 10^5$ ($200{,}001$ coefficients), so the smallest valid power-of-two FFT size is

$$n = 2^{18} = 262{,}144.$$

Precision breaks down in two distinct ways:

1. **Output coefficients exceed exact `f64` representation.**
   The middle coefficient $c_{10^5} = \sum_{i=0}^{10^5} a_i b_{10^5 - i}$ sums $100{,}001$ products of size $\approx 10^{12}$, giving
   $$c_{10^5} \approx 10^5 \cdot 10^{12} = 10^{17}.$$
   This is more than $11$ times larger than $2^{53}$. Because $2^{56} \approx 7.21 \times 10^{16} \le 10^{17} < 1.44 \times 10^{17} \approx 2^{57}$, an `f64` near $10^{17}$ has exponent $e = 56$ and spacing
   $$\operatorname{ULP}(10^{17}) = 2^{56 - 52} = 2^4 = 16.$$
   Adjacent representable floats near $c_{10^5}$ are **16 apart**. Even with zero arithmetic error, `f64` cannot distinguish the true integer from neighbors up to $8$ away.

2. **Large intermediate values corrupt even the small coefficients.**
   An edge coefficient like $c_0 = a_0 b_0 \approx 10^{12}$ sits well below $2^{53}$, yet it still fails to round cleanly. At index $k = 0$ (evaluation at $x = 1$), $A(1) \approx 10^5 \cdot 10^6 = 10^{11}$ and $B(1) \approx 10^{11}$, so their pointwise product is
   $$Y_0 = A(1) B(1) \approx 10^{22}.$$
   Since $2^{73} \approx 9.44 \times 10^{21} \le 10^{22} < 1.89 \times 10^{22} \approx 2^{74}$, the spacing at $Y_0$ is
   $$\operatorname{ULP}(10^{22}) = 2^{73 - 52} = 2^{21} = 2{,}097{,}152.$$
   Just rounding $Y_0$ to the nearest `f64` introduces up to half an ULP of error, $2^{20} = 1{,}048{,}576$. In the inverse FFT, $Y_0$ contributes equally to every $c_k$ before division by $n = 2^{18}$, injecting an error of
   $$\frac{2^{20}}{2^{18}} = 4$$
   into **every** output coefficient—eight times the $0.5$ rounding threshold—before even counting the error from 18 stages of forward and inverse butterflies.

No amount of clever twiddle-factor precomputation can beat this barrier: it is inherent to 53-bit floating-point arithmetic. To multiply large-coefficient integer polynomials exactly, we have to leave floating-point numbers behind altogether.

<!-- PAGE 10 -->

## Banishing Floating Point: The Number Theoretic Transform (NTT)

### The Minimal Algebraic Ingredients of FFT

Leaving floating-point numbers behind does not require inventing a new algorithm. Nothing in our proofs of the FFT or its inverse ever depended on complex numbers, angles, or trigonometry. We used $\mathbb{C}$ only because it handed us a convenient set of roots of unity.

Strip away the geometry, and the entire Cooley-Tukey algorithm and its Vandermonde inversion use just ring arithmetic ($+$, $-$, $\times$) plus two algebraic ingredients in a commutative ring $R$:

1. A **primitive $n$-th root of unity** $\omega_n \in R$, meaning $\omega_n^n = 1$ and $\omega_n^k \neq 1$ for every $1 \le k < n$.
2. A **multiplicative inverse** $n^{-1} \in R$, meaning $n \cdot n^{-1} = 1$.

In a general ring with zero divisors, one must also ensure those divisors do not break negation or series cancellation. In a **field**—where every nonzero element has a multiplicative inverse, so $ab = 0$ forces $a = 0$ or $b = 0$—those two ingredients alone are sufficient. In particular, they hold in the finite field $\mathbb{Z}_p$ (integers modulo a prime $p$) whenever $n$ divides $p - 1$.

#### Why $\mathbb{Z}_p$ Has Primitive $n$-th Roots Whenever $n \mid (p - 1)$

For any prime $p$, the nonzero residues $\mathbb{Z}_p^\times = \{1, 2, \dots, p - 1\}$ form a cyclic group of order $p - 1$ under multiplication. That means there exists a generator $g \in \mathbb{Z}_p^\times$ (a primitive root modulo $p$) whose powers $g^0, g^1, \dots, g^{p-2}$ visit every nonzero residue modulo $p$ exactly once.

If $n$ divides $p - 1$, define

$$\omega_n = g^{(p - 1) / n} \bmod p.$$

Then $\omega_n^n = g^{p-1} \equiv 1 \pmod p$ by Fermat's Little Theorem. For any $1 \le k < n$, the exponent $k(p - 1)/n$ lies strictly between $0$ and $p - 1$, so $\omega_n^k \not\equiv 1 \pmod p$. Thus $\omega_n$ has exact multiplicative order $n$: it is a primitive $n$-th root of unity in $\mathbb{Z}_p$.

#### Auditing the Four Properties of FFT in $\mathbb{Z}_p$

Fix a prime $p$, a power of two $n = 2^m$ dividing $p - 1$, and a primitive $n$-th root of unity $\omega_n \in \mathbb{Z}_p$. Every structural fact used in the forward and inverse FFT follows verbatim from field algebra—no unit circle required.

**1. Negation Property ($\omega_n^{k + n/2} = -\omega_n^k$)**

Since $n$ is even, $(\omega_n^{n/2})^2 = \omega_n^n = 1$, which rearranges to

$$(\omega_n^{n/2} - 1)(\omega_n^{n/2} + 1) = 0.$$

Because $\mathbb{Z}_p$ is a field, it has no zero divisors, so one of the two factors must vanish. Since $\omega_n$ is primitive and $0 < n/2 < n$, we know $\omega_n^{n/2} \neq 1$. Therefore $\omega_n^{n/2} = -1$, and multiplying by $\omega_n^k$ gives

$$\omega_n^{k + n/2} = -\omega_n^k \qquad \text{for all } k.$$

This guarantees the butterfly pairing $(u + wv,\; u - wv)$ works at every stage.

**2. Halving Lemma (Squaring collapses $n$-th roots to $(n/2)$-th roots)**

Set $\omega_{n/2} = \omega_n^2$. Then $\omega_{n/2}^{n/2} = \omega_n^n = 1$, and for $1 \le k < n/2$ we have $\omega_{n/2}^k = \omega_n^{2k} \neq 1$ because $0 < 2k < n$. Hence $\omega_n^2$ is a primitive $(n/2)$-th root of unity.

Moreover, by the Negation Property,

$$(\omega_n^{k + n/2})^2 = (-\omega_n^k)^2 = (\omega_n^k)^2 = \omega_{n/2}^k.$$

Squaring the $n$ distinct powers $\{\omega_n^0, \dots, \omega_n^{n-1}\}$ produces the $n/2$ distinct powers of $\omega_{n/2}$, each exactly twice. By induction, $\omega_n^{2^t}$ is a primitive $(n / 2^t)$-th root of unity at every recursion depth down to $n = 1$.

**3. Geometric Series Cancellation (Orthogonality of $V_n$)**

In $\mathbb{C}$, the inverse Vandermonde matrix used $\overline{\omega_n}$, which only mattered because $|\omega_n| = 1$ implies $\overline{\omega_n} = \omega_n^{-1}$. In $\mathbb{Z}_p$, there is no complex conjugation; we use the multiplicative inverse $\omega_n^{-1} = \omega_n^{n-1}$ directly.

Let $V_n$ have entry $(j, k) = \omega_n^{jk}$, and let $W_n$ have entry $(m, k) = \omega_n^{-mk}$. Entry $(j, k)$ of the product $V_n W_n$ is

$$S = \sum_{m=0}^{n-1} \omega_n^{(j - k)m} = \sum_{m=0}^{n-1} r^m, \qquad r = \omega_n^{j - k}.$$

- **Diagonal ($j = k$):** $r = \omega_n^0 = 1$, so $S = \sum_{m=0}^{n-1} 1 = n$.
- **Off-diagonal ($j \neq k$):** Write $d = j - k$. Since $0 < |d| < n$, $n$ does not divide $d$, so $r = \omega_n^d = \omega_n^{d \bmod n} \neq 1$. Multiplying $S$ by $r - 1$ telescopes the sum:

$$(r - 1) S = r^n - 1 = (\omega_n^n)^d - 1 = 1^d - 1 = 0.$$

Because $\mathbb{Z}_p$ has no zero divisors and $r - 1 \neq 0$, we must have $S = 0$. Therefore $V_n W_n = n I$.

Note also that $\omega_n^{-1} = \omega_n^{n-1}$ is itself a primitive $n$-th root of unity (since $\gcd(n - 1, n) = 1$), so multiplying by $W_n$ runs the exact same FFT butterfly algorithm with $\omega_n^{-1}$ in place of $\omega_n$.

**4. Division by $n$ (Existence of $n^{-1}$)**

Turning $V_n W_n = n I$ into $V_n^{-1} = n^{-1} W_n$ requires multiplying by $n^{-1} \bmod p$. An inverse exists in $\mathbb{Z}_p$ if and only if $p \nmid n$. Because $n$ divides $p - 1$, we have $1 \le n \le p - 1 < p$, so $p \nmid n$ is satisfied automatically.

Every proof from earlier now carries over line for line into exact modular integer arithmetic. The resulting algorithm is the **Number Theoretic Transform (NTT)**.

#### Concrete Contrast: 4-th Roots of Unity in $\mathbb{C}$ vs. $\mathbb{Z}_{17}$

Take $n = 4$ and $p = 17$. Since $4$ divides $p - 1 = 16$, $\mathbb{Z}_{17}$ has primitive $4$-th roots of unity. Pick $\omega_4 = 4 \in \mathbb{Z}_{17}$ and compute its powers modulo $17$:

- $4^0 = 1 \equiv 1 \pmod{17}$
- $4^1 = 4 \equiv 4 \pmod{17}$
- $4^2 = 16 \equiv -1 \pmod{17}$
- $4^3 = 64 = 3 \cdot 17 + 13 \equiv 13 \equiv -4 \pmod{17}$
- $4^4 = 4 \cdot 13 = 52 = 3 \cdot 17 + 1 \equiv 1 \pmod{17}$

No smaller positive power equals $1$, so $\omega_4 = 4$ is a primitive $4$-th root of unity. Comparing it term by term against $\omega_4 = i$ in $\mathbb{C}$ shows an exact structural mirror:

| Power | In $\mathbb{C}$ ($\omega_4 = i$) | In $\mathbb{Z}_{17}$ ($\omega_4 = 4$) | Role |
| :--- | :--- | :--- | :--- |
| $\omega_4^0$ | $1$ | $1$ | Identity |
| $\omega_4^1$ | $i$ | $4$ | Primitive $4$-th root |
| $\omega_4^2$ | $-1$ | $16 \equiv -1$ | Negation ($\omega_4^{n/2} = -1$) |
| $\omega_4^3$ | $-i$ | $13 \equiv -4$ | Opposite of $\omega_4^1$, and equal to $\omega_4^{-1}$ |

We can check all four properties directly in $\mathbb{Z}_{17}$:

- **Negation:** $4^2 = 16 \equiv -1 \pmod{17}$ mirrors $i^2 = -1$, and $4^3 = 13 \equiv -4 \pmod{17}$ mirrors $i^3 = -i$.
- **Halving:** Squaring $\{1, 4, 16, 13\}$ modulo $17$ yields
  $$1^2 \equiv 1, \quad 4^2 = 16, \quad 16^2 = 256 \equiv 1, \quad 13^2 = 169 = 9 \cdot 17 + 16 \equiv 16 \pmod{17}.$$
  The set collapses to $\{1, 16\} = \{1, -1\}$—the $2$-nd roots of unity in $\mathbb{Z}_{17}$, each appearing twice, just as squaring $\{1, i, -1, -i\}$ collapses to $\{1, -1\}$.
- **Geometric series cancellation:** Summing the four roots gives
  $$1 + 4 + 16 + 13 = 34 = 2 \cdot 17 \equiv 0 \pmod{17},$$
  matching $1 + i + (-1) + (-i) = 0$. The other off-diagonal sums vanish too: for $d = 2$, $1 + 16 + 1 + 16 = 34 \equiv 0 \pmod{17}$; for $d = 3$, $1 + 13 + 16 + 4 = 34 \equiv 0 \pmod{17}$.
- **Inverse root and division by $n$:** Since $4 \cdot 13 = 52 = 3 \cdot 17 + 1 \equiv 1 \pmod{17}$, we have $\omega_4^{-1} \equiv 13 \pmod{17}$ and $4^{-1} \equiv 13 \pmod{17}$ (the two inverses share the value $13$ here only by coincidence, because both $\omega_4$ and $n$ equal $4$).

Every butterfly and every Vandermonde cancellation in $\mathbb{Z}_{17}$ runs with exact integers and zero rounding error. The only catch is that the final polynomial coefficients are recovered modulo $p$—which leads directly to choosing primes $p$ large enough, and divisible by high enough powers of two, for real problem sizes.

<!-- PAGE 11 -->

### NTT-Friendly Primes and Exact Modular Convolution

To run a radix-2 iterative FFT of length $n = 2^m$ in $\mathbb{Z}_p$, we need $2^m$ to divide $p - 1$. That puts a direct structural requirement on the prime $p$: write $p - 1$ by factoring out all powers of two,

$$p = c \cdot 2^k + 1,$$

where $c$ is odd and $k \ge 1$. Such a prime supports every power-of-two transform length $n = 2^m$ up to $2^k$.

Given any primitive root $g$ modulo $p$, the primitive $n$-th root of unity for a transform of size $n = 2^m \le 2^k$ is

$$\omega_n = g^{(p - 1)/n} \bmod p.$$

At each bottom-up butterfly stage of length $L = 2, 4, \dots, n$, the stage root is $\omega_L = g^{(p - 1)/L} \bmod p$, and its inverse for the inverse transform is $\omega_L^{-1} = \omega_L^{p - 2} \bmod p$ by Fermat's Little Theorem (since $\omega_L^{p-1} \equiv 1 \pmod p$). The final scaling factor is $n^{-1} = n^{p - 2} \bmod p$.

One quiet bonus over floating-point FFT: modular multiplication is exact. Updating the twiddle factor via `w = w * w_len % p` inside the inner butterfly loop accumulates zero rounding drift.

#### Why $998244353$ Is Everywhere

The standard competitive programming modulus is

$$p = 998{,}244{,}353 = 119 \cdot 2^{23} + 1, \qquad g = 3.$$

It hits three practical sweet spots at once:

- **High power-of-two capacity:** $2^{23} = 8{,}388{,}608$, so it supports multiplying polynomials whose product has degree over eight million.
- **Fast 32/64-bit arithmetic:** Since $p < 2^{30}$, adding two residues $u + v < 2p < 2^{31}$ fits in a 32-bit integer, and multiplying two residues $u \cdot v < p^2 \approx 9.96 \times 10^{17} < 2^{60}$ fits comfortably inside a 64-bit integer without needing 128-bit math.
- **Tiny primitive root:** $g = 3$ is easy to remember and hard-code.

#### Iterative NTT Implementation

Replacing complex numbers with `u64` residues modulo $p$ turns the in-place iterative FFT directly into an exact iterative NTT:

```rust
const MOD: u64 = 998_244_353;
const PRIMITIVE_ROOT: u64 = 3;

fn mod_pow(mut base: u64, mut exp: u64) -> u64 {
    let mut res = 1;
    base %= MOD;
    while exp > 0 {
        if exp & 1 == 1 {
            res = res * base % MOD;
        }
        base = base * base % MOD;
        exp >>= 1;
    }
    res
}

fn ntt(a: &mut [u64], invert: bool) {
    let n = a.len();
    debug_assert!(n.is_power_of_two() && (MOD - 1) % n as u64 == 0);

    // 1. In-place bit-reversal permutation
    let mut j = 0usize;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j ^= bit;
        if i < j {
            a.swap(i, j);
        }
    }

    // 2. Bottom-up butterfly stages
    let mut len = 2;
    while len <= n {
        let mut w_len = mod_pow(PRIMITIVE_ROOT, (MOD - 1) / len as u64);
        if invert {
            w_len = mod_pow(w_len, MOD - 2);
        }
        for i in (0..n).step_by(len) {
            let mut w = 1u64;
            for k in 0..(len / 2) {
                let u = a[i + k];
                let v = a[i + k + len / 2] * w % MOD;
                a[i + k] = if u + v >= MOD { u + v - MOD } else { u + v };
                a[i + k + len / 2] = if u >= v { u - v } else { u + MOD - v };
                w = w * w_len % MOD;
            }
        }
        len <<= 1;
    }

    // 3. Scale by n^(-1) for the inverse transform
    if invert {
        let n_inv = mod_pow(n as u64, MOD - 2);
        for x in a.iter_mut() {
            *x = *x * n_inv % MOD;
        }
    }
}
```

To convolve two coefficient slices `a` and `b`, zero-pad both to the smallest power of two $n \ge \text{a.len()} + \text{b.len()} - 1$, call `ntt(&mut a, false)` and `ntt(&mut b, false)`, multiply pointwise modulo `MOD`, and call `ntt(&mut a, true)`.

#### Worked Example: Exact $n = 4$ NTT Modulo $17$

Multiply $A(x) = 1 + 2x$ and $B(x) = 3 + x$ modulo $p = 17 = 1 \cdot 2^4 + 1$ using the primitive root $g = 3$. Because $\deg(A) + \deg(B) = 2$, we zero-pad to $n = 4$:

$$a = [1, 2, 0, 0], \qquad b = [3, 1, 0, 0].$$

Compute the transform constants modulo $17$:

- $\omega_4 = g^{(17 - 1)/4} = 3^4 = 81 \equiv 13 \pmod{17}$, with powers $(1, 13, 16, 4)$.
- $\omega_2 = \omega_4^2 = 169 \equiv 16 \equiv -1 \pmod{17}$.
- $\omega_4^{-1} = \omega_4^3 \equiv 4 \pmod{17}$ (check: $13 \cdot 4 = 52 \equiv 1 \pmod{17}$).
- $n^{-1} = 4^{-1} \equiv 13 \pmod{17}$ (check: $4 \cdot 13 = 52 \equiv 1 \pmod{17}$).

**Step 1: Forward NTT of $a = [1, 2, 0, 0]$ with $\omega_4 = 13$.**

- **Bit-reversal** (swap indices $1$ and $2$): $[1, 0, 2, 0]$.
- **Stage 1 ($\text{len} = 2$, $w = 1$):**
  - Pair $(0, 1)$: $(1 + 0,\; 1 - 0) = (1, 1)$.
  - Pair $(2, 3)$: $(2 + 0,\; 2 - 0) = (2, 2)$.
  - Array: $[1, 1, 2, 2]$.
- **Stage 2 ($\text{len} = 4$, $w \in \{1, 13\}$):**
  - $k = 0$ ($u = 1, v = 2, w = 1$): $wv = 2$, so $(1 + 2,\; 1 - 2) \equiv (3, 16) \pmod{17}$.
  - $k = 1$ ($u = 1, v = 2, w = 13$): $wv = 26 \equiv 9$, so $(1 + 9,\; 1 - 9) \equiv (10, 9) \pmod{17}$.
  - Result: $\hat{a} = [3, 10, 16, 9]$.

**Step 2: Forward NTT of $b = [3, 1, 0, 0]$ with $\omega_4 = 13$.**

- **Bit-reversal:** $[3, 0, 1, 0]$.
- **Stage 1 ($\text{len} = 2$, $w = 1$):** $[3, 3, 1, 1]$.
- **Stage 2 ($\text{len} = 4$, $w \in \{1, 13\}$):**
  - $k = 0$ ($u = 3, v = 1, w = 1$): $(3 + 1,\; 3 - 1) = (4, 2)$.
  - $k = 1$ ($u = 3, v = 1, w = 13$): $(3 + 13,\; 3 - 13) \equiv (16, 7) \pmod{17}$.
  - Result: $\hat{b} = [4, 16, 2, 7]$.

**Step 3: Pointwise multiplication modulo $17$.**

$$\hat{c} = [3 \cdot 4,\; 10 \cdot 16,\; 16 \cdot 2,\; 9 \cdot 7] \bmod 17 = [12,\; 160,\; 32,\; 63] \bmod 17 = [12, 7, 15, 12].$$

**Step 4: Inverse NTT of $\hat{c} = [12, 7, 15, 12]$ with $\omega_4^{-1} = 4$.**

- **Bit-reversal:** $[12, 15, 7, 12]$.
- **Stage 1 ($\text{len} = 2$, $w = 1$):**
  - Pair $(0, 1)$: $(12 + 15,\; 12 - 15) = (27, -3) \equiv (10, 14) \pmod{17}$.
  - Pair $(2, 3)$: $(7 + 12,\; 7 - 12) = (19, -5) \equiv (2, 12) \pmod{17}$.
  - Array: $[10, 14, 2, 12]$.
- **Stage 2 ($\text{len} = 4$, $w \in \{1, 4\}$):**
  - $k = 0$ ($u = 10, v = 2, w = 1$): $(10 + 2,\; 10 - 2) = (12, 8)$.
  - $k = 1$ ($u = 14, v = 12, w = 4$): $wv = 48 \equiv 14$, so $(14 + 14,\; 14 - 14) \equiv (11, 0) \pmod{17}$.
  - Unscaled array: $[12, 11, 8, 0]$.
- **Scale by $4^{-1} = 13 \pmod{17}$:**

$$[12 \cdot 13,\; 11 \cdot 13,\; 8 \cdot 13,\; 0 \cdot 13] \bmod 17 = [156,\; 143,\; 104,\; 0] \bmod 17 = [3, 7, 2, 0].$$

That recovers $A(x)B(x) = 3 + 7x + 2x^2$ using pure integer arithmetic, with no floating point anywhere.

#### Handling Arbitrary Moduli Like $10^9 + 7$

Not every problem gives an NTT-friendly prime. For $M = 10^9 + 7$, we have

$$M - 1 = 10^9 + 6 = 2 \cdot 500{,}000{,}003.$$

The largest power of two dividing $M - 1$ is $2^1 = 2$, so $\mathbb{Z}_{10^9 + 7}$ has no primitive $4$-th, $8$-th, or $2^m$-th roots of unity. Two standard techniques compute exact convolutions modulo any $M \approx 10^9$:

**1. Coefficient splitting (base $B = 2^{15}$) with `f64` FFT**

Set $B = 2^{15} = 32{,}768$. Because $B^2 = 2^{30} > 10^9 + 7$, every coefficient $a_i \in [0, M - 1]$ splits into two 15-bit halves: $a_i = a_{0,i} + B \cdot a_{1,i}$ with $0 \le a_{0,i}, a_{1,i} < 2^{15}$. Write $A(x) = A_0(x) + B A_1(x)$ and $B(x) = B_0(x) + B B_1(x)$. Then

$$A(x)B(x) = A_0 B_0 + B(A_0 B_1 + A_1 B_0) + B^2 A_1 B_1.$$

Every sub-product has coefficients bounded by $2n \cdot (2^{15})^2 = n \cdot 2^{31}$. For $n$ up to $10^6$, that stays safely below the $2^{53}$ exact-integer limit of `f64`—so standard `f64` FFT computes all three terms ($A_0 B_0$, $A_0 B_1 + A_1 B_0$, and $A_1 B_1$) exactly after rounding. Recombining each rounded integer coefficient via $(c_0 + B c_1 + B^2 c_2) \bmod M$ gives the exact answer.

**2. Three NTT primes + Chinese Remainder Theorem (CRT)**

If you want zero floating-point arithmetic, compute the exact integer coefficients of $A(x)B(x)$ first, then reduce modulo $M$. For $n \le 2^{23}$ and $M \le 10^9 + 7$, no unreduced coefficient can exceed $n(M - 1)^2 \approx 8.4 \times 10^{24}$.

Pick three distinct NTT-friendly primes whose product exceeds that bound—for instance:

- $p_1 = 998{,}244{,}353 = 119 \cdot 2^{23} + 1$ ($g = 3$)
- $p_2 = 167{,}772{,}161 = 5 \cdot 2^{25} + 1$ ($g = 3$)
- $p_3 = 469{,}762{,}049 = 7 \cdot 2^{26} + 1$ ($g = 3$)

Their product is $p_1 p_2 p_3 \approx 7.87 \times 10^{25} > n(M - 1)^2$. Run exact NTT modulo $p_1$, $p_2$, and $p_3$ to get each coefficient's three residues $(r_1, r_2, r_3)$. By the Chinese Remainder Theorem, those three residues uniquely determine the exact integer coefficient modulo $p_1 p_2 p_3$. Reconstructing it with Garner's algorithm keeps all intermediate values in 64- or 128-bit integers and reduces the final coefficient directly modulo $M$.

<!-- PAGE 12 -->

## Spotting Convolutions in the Wild

### The Index-Sum Signature ($i + j = k$): Counting and Generating Functions

With FFT and NTT in hand, multiplying two degree-$n$ polynomials takes $O(n \log n)$ time. The remaining skill is spotting when a problem that never mentions polynomials is still a polynomial multiplication underneath.

The signature to watch for is an aggregation indexed by a sum:

$$C[k] = \sum_{i + j = k} A[i] \cdot B[j].$$

This operation is the **discrete convolution** of $A$ and $B$. If you encode $A$ and $B$ as polynomials $A(x) = \sum_i A[i] x^i$ and $B(x) = \sum_j B[j] x^j$, multiplying $x^i \cdot x^j = x^{i+j}$ collects every product $A[i] B[j]$ with $i + j = k$ into the coefficient of $x^k$. In notation, $[x^k](A(x)B(x)) = C[k]$.

The translation dictionary is always the same:

- **Exponents** track the additive quantity (a value, sum, weight, or item count).
- **Coefficients** track the counts, frequencies, or DP state values.

If the additive quantity can be negative—say in $[-M, M]$—shift every value up by $M$ so all exponents lie in $[0, 2M]$. The condition $i + j = k$ simply becomes $(i + M) + (j + M) = k + 2M$.

#### Sumsets and Pair Counting

Given two multisets $S_1$ and $S_2$ of non-negative integers, suppose you want the number of ordered pairs $(a, b) \in S_1 \times S_2$ summing to $k$, for every $k$ at once. Build the frequency polynomials

$$A(x) = \sum_{a \in S_1} x^a, \qquad B(x) = \sum_{b \in S_2} x^b,$$

where the coefficient of $x^v$ is the multiplicity of $v$ in the multiset. The coefficient $[x^k](A(x)B(x))$ is the exact number of pairs $(a, b) \in S_1 \times S_2$ with $a + b = k$. If you only need the boolean sumset $S_1 + S_2$, check whether $[x^k](A(x)B(x)) > 0$.

**Example.** Take $S_1 = \{1, 2, 2, 4\}$ and $S_2 = \{0, 2, 3\}$. Their frequency polynomials are

$$A(x) = x + 2x^2 + x^4, \qquad B(x) = 1 + x^2 + x^3.$$

Expanding their product gives

$$A(x)B(x) = x + 2x^2 + x^3 + 4x^4 + 2x^5 + x^6 + x^7.$$

The coefficient of $x^4$ is $4$, arising from three index-sum contributions:

$$A[1]B[3] + A[2]B[2] + A[4]B[0] = 1 \cdot 1 + 2 \cdot 1 + 1 \cdot 1 = 4.$$

Those match the exact four ordered pairs summing to $4$: $(1, 3)$, $(2, 2)$ using the first $2 \in S_1$, $(2, 2)$ using the second $2 \in S_1$, and $(4, 0)$. As a sanity check, the sum of all coefficients is $1 + 2 + 1 + 4 + 2 + 1 + 1 = 12 = |S_1| \cdot |S_2|$.

A common variant asks for unordered pairs of *distinct* elements from a single multiset $S$. Squaring $A(x)$ counts all ordered pairs, including pairing each element with itself ($a + a = 2a$). Subtracting $A(x^2)$ removes those diagonal pairs, and dividing every coefficient by $2$ gives the unordered count:

$$C(x) = \frac{A(x)^2 - A(x^2)}{2}.$$

#### Subset-Count Transitions and Generating Functions

Any dynamic programming transition that merges two independent choices by adding their costs or sizes is also a convolution. If group 1 has $\text{dp}_1[i]$ ways to reach total $i$ and group 2 has $\text{dp}_2[j]$ ways to reach total $j$, then combining one choice from each group gives

$$\text{dp}_{\text{merged}}[k] = \sum_{i + j = k} \text{dp}_1[i] \cdot \text{dp}_2[j].$$

In polynomial form, merging two independent DP tables is just multiplying their **ordinary generating functions** $P_1(x) \cdot P_2(x)$.

For 0/1 subset-sum counting, a single item of weight $w$ offers two choices: skip it (weight $0$, $1$ way) or take it (weight $w$, $1$ way). That item is the factor $(1 + x^w)$. More generally, an item with $c$ identical copies of weight $w$ is the factor $1 + x^w + x^{2w} + \dots + x^{cw}$. Across $m$ independent items with weights $w_1, \dots, w_m$, the number of subsets with total weight $k$ is $[x^k]P(x)$, where

$$P(x) = \prod_{r=1}^{m} (1 + x^{w_r}).$$

For instance, three items of weights $1, 2, 2$ give

$$(1 + x)(1 + x^2)(1 + x^2) = (1 + x)(1 + 2x^2 + x^4) = 1 + x + 2x^2 + 2x^3 + x^4 + x^5.$$

Reading off $[x^3] = 2$ tells you there are two subsets summing to $3$ (the weight-$1$ item paired with either weight-$2$ item), and $P(1) = 8 = 2^3$ accounts for all subsets.

#### Multiplying $m$ Small Polynomials in $O(N \log^2 N)$

Generating-function problems often ask for the product of $m$ polynomials $P_1(x), \dots, P_m(x)$ whose degrees sum to $N = \sum_{r=1}^{m} d_r$ (assuming constant factors with $d_r = 0$ are folded in separately in $O(N)$ time).

Multiplying them sequentially from left to right—`acc = acc * P_r`—destroys the speedup. If each $P_r$ has degree $1$ and $m = N$, then after $r$ steps `acc` has degree $r$, so step $r$ runs an FFT of size $\Theta(r)$ just to multiply by a binomial. Summing over $r = 1, \dots, N$ takes $\Theta(N^2 \log N)$, which is slower than a plain $O(N^2)$ knapsack loop.

The fix is to merge the polynomials in a binary tree instead of a linear chain. There are two clean ways to do this, both running in $O(N \log N \log m) \le O(N \log^2 N)$ time:

1. **Balanced divide-and-conquer tree.** Recursively multiply the left half $P_1 \cdots P_{\lfloor m/2 \rfloor}$ and the right half $P_{\lfloor m/2 \rfloor + 1} \cdots P_m$, then combine them with one FFT. The tree has $\lceil \log_2 m \rceil$ levels. Every original polynomial appears in exactly one subproblem per level, so the degrees across each level sum to $N$. One level therefore costs $\sum_j O(N_j \log N_j) = O(N \log N)$, giving $O(N \log N \log m)$ total.

2. **Min-heap (merge smallest degrees first).** Put all $m$ polynomials into a min-heap ordered by degree. Repeatedly pop the two smallest polynomials, multiply them via FFT or NTT, and push the product back until one polynomial remains.

To see why the min-heap is always $O(N \log^2 N)$—and never worse than balanced splitting—associate each internal merge node $v$ with its output degree $d_v$. Its FFT costs $O(d_v \log d_v) \le O(d_v \log N)$. Summing $d_v$ over all internal nodes counts each leaf $r$ once for every ancestor above it, so

$$\sum_{v \text{ internal}} d_v = \sum_{r=1}^{m} d_r \cdot \text{depth}(r).$$

This is the weighted external path length of the merge tree. By Huffman's optimality theorem, repeatedly merging the two smallest weights minimizes $\sum_{r=1}^m d_r \cdot \text{depth}(r)$ over *all* binary trees. Because the balanced tree already achieves at most $N \lceil \log_2 m \rceil$, the min-heap achieves at most $N \lceil \log_2 m \rceil$ as well, yielding $O(N \log N \log m)$ total work—and strictly less work whenever degrees are lopsided.

**Example.** Multiply five polynomials of degrees $[8, 1, 1, 1, 1]$ ($N = 12$):

- **Linear left-to-right:** merges produce degrees $9, 10, 11, 12$. Sum of product degrees: $9 + 10 + 11 + 12 = 42$.
- **Min-heap:** merges $(1, 1) \to 2$, $(1, 1) \to 2$, $(2, 2) \to 4$, and finally $(4, 8) \to 12$. Sum of product degrees: $2 + 2 + 4 + 12 = 20$. The degree-$8$ polynomial stays untouched until the very last multiplication.

In Rust, store `(Reverse(len), index)` in a `BinaryHeap` rather than storing the vectors themselves, so heap comparisons stay $O(1)$ instead of comparing vectors element by element:

```rust
use std::cmp::Reverse;
use std::collections::BinaryHeap;

fn multiply_all(mut polys: Vec<Vec<u64>>) -> Vec<u64> {
    if polys.is_empty() {
        return vec![1];
    }
    let mut heap: BinaryHeap<(Reverse<usize>, usize)> = polys
        .iter()
        .enumerate()
        .map(|(i, p)| (Reverse(p.len()), i))
        .collect();

    while heap.len() > 1 {
        let (_, i) = heap.pop().unwrap();
        let (_, j) = heap.pop().unwrap();
        let a = std::mem::take(&mut polys[i]);
        let b = std::mem::take(&mut polys[j]);
        polys[i] = convolve(&a, &b);
        heap.push((Reverse(polys[i].len()), i));
    }

    let (_, root) = heap.pop().unwrap();
    std::mem::take(&mut polys[root])
}
```

<!-- PAGE 13 -->

### The Index-Difference Signature ($i - j = k$): Reversal and String Matching

Not every FFT problem sums pairs of indices. Many problems aggregate over a constant index *difference* instead:

$$D[k] = \sum_{i - j = k} A[i] \cdot B[j],$$

where $A$ has length $n$ (indices $0, \dots, n - 1$) and $B$ has length $m$ (indices $0, \dots, m - 1$). This operation is the **cross-correlation** of $A$ and $B$. Rewriting $i = k + j$ shows what it computes geometrically—a sliding-window dot product of $B$ shifted to offset $k$ inside $A$:

$$D[k] = \sum_{j} A[k + j] \cdot B[j].$$

#### Reducing Differences to Sums by Reversing $B$

A cross-correlation turns into a standard convolution after reversing $B$. Define the reversed array

$$B^{\text{rev}}[j'] = B[m - 1 - j'], \qquad j' \in \{0, \dots, m - 1\}.$$

Substitute $j = m - 1 - j'$ (equivalently, $j' = m - 1 - j$) into the index condition:

$$i - j = k \iff i - (m - 1 - j') = k \iff i + j' = k + m - 1.$$

The difference $i - j$ becomes a sum $i + j'$ shifted by the constant $m - 1$. Therefore,

$$D[k] = \sum_{i - j = k} A[i] \cdot B[j] = \sum_{i + j' = k + m - 1} A[i] \cdot B^{\text{rev}}[j'] = (A * B^{\text{rev}})[k + m - 1].$$

Every valid offset $k \in [-(m - 1),\, n - 1]$ maps to a non-negative index $k + m - 1 \in [0,\, n + m - 2]$ in the convolution $A * B^{\text{rev}}$. In particular, when $m \le n$, the $n - m + 1$ full-overlap window positions $k = 0, 1, \dots, n - m$ live at indices $m - 1$ through $n - 1$ of $A * B^{\text{rev}}$.

This single trick computes all sliding-window dot products in $O((n + m) \log(n + m))$ time. For instance, if you want the Hamming match count between a text $T$ and a pattern $P$ at every alignment $i$, you can form indicator arrays $A_c[i] = [T[i] = c]$ and $B_c[j] = [P[j] = c]$ for each character $c$ in the alphabet $\Sigma$ and sum their cross-correlations. That runs in $O(|\Sigma| n \log n)$, which is fast for binary or DNA alphabets, but scales linearly with $|\Sigma|$.

#### Wildcard String Matching in $O(n \log n)$

Now suppose you have a text $T$ of length $n$ and a pattern $P$ of length $m \le n$ over an arbitrary alphabet, and $P$ may contain wildcard characters `'?'` that match any letter. Classical linear-time matchers like KMP break down because wildcards destroy the transitivity of equality: $a = \text{`?'}$ and $\text{`?'} = b$ does not imply $a = b$.

Instead, map each alphabet character to a positive integer (`'a'` $\mapsto 1$, `'b'` $\mapsto 2$, `'c'` $\mapsto 3$, $\dots$) and map `'?'` to $0$. At every starting index $i \in [0, n - m]$, define the **squared-error mismatch score**:

$$M(i) = \sum_{j=0}^{m-1} (T[i + j] - P[j])^2 \cdot P[j].$$

Because every letter is positive and `'?'` is $0$, each term satisfies $(T[i + j] - P[j])^2 \ge 0$ and $P[j] \ge 0$. Squaring the difference is essential: without it, a positive error at one position could cancel a negative error at another. Since every term is non-negative, $M(i) = 0$ if and only if every term vanishes individually:

- If $P[j] = 0$ (a wildcard), the trailing factor $P[j]$ zeros the term regardless of $T[i + j]$.
- If $P[j] > 0$ (a regular character), the term is $0$ if and only if $T[i + j] = P[j]$.

Thus $M(i) = 0$ if and only if $P$ matches $T$ at index $i$.

Expanding the square splits $M(i)$ into three cross-correlations:

$$M(i) = \sum_{j=0}^{m-1} T[i + j]^2 \, P[j] \; - \; 2 \sum_{j=0}^{m-1} T[i + j] \, P[j]^2 \; + \; \sum_{j=0}^{m-1} P[j]^3.$$

Applying the reversal identity to each sum:

1. $\sum_{j=0}^{m-1} T[i + j]^2 P[j] = (T^2 * P^{\text{rev}})[i + m - 1]$.
2. $\sum_{j=0}^{m-1} T[i + j] P[j]^2 = (T * (P^2)^{\text{rev}})[i + m - 1]$.
3. $\sum_{j=0}^{m-1} P[j]^3$ does not depend on $i$ at all—it is a single $O(m)$ constant (or equivalently, the trivial cross-correlation of an all-ones array with $P^3$).

If wildcards can also appear in the *text* $T$ (again mapped to $0$), multiply the score by $T[i + j]$ as well:

$$M_{\text{both}}(i) = \sum_{j=0}^{m-1} (T[i + j] - P[j])^2 \, T[i + j] \, P[j] = \sum_{j=0}^{m-1} T[i+j]^3 P[j] - 2 \sum_{j=0}^{m-1} T[i+j]^2 P[j]^2 + \sum_{j=0}^{m-1} T[i+j] P[j]^3.$$

Now all three terms depend on $i$, requiring three genuine convolutions: $T^3 * P^{\text{rev}}$, $T^2 * (P^2)^{\text{rev}}$, and $T * (P^3)^{\text{rev}}$. Either way, the runtime is $O(n \log n)$, completely independent of the alphabet size.

Two implementation notes matter in practice:

- **Single inverse FFT.** Because the DFT is linear, you can combine the pointwise products in frequency space—$\text{DFT}(T^2) \cdot \text{DFT}(P^{\text{rev}}) - 2\,\text{DFT}(T) \cdot \text{DFT}((P^2)^{\text{rev}})$—and run only one inverse FFT.
- **Precision vs. modulo.** For lowercase English ($|\Sigma| = 26$) and $m \le 10^6$, the maximum possible score is $m \cdot 26^3 \approx 1.8 \times 10^{10}$ (or $m \cdot 26^4 \approx 4.6 \times 10^{11}$ with text wildcards), well below the $2^{53} \approx 9 \times 10^{15}$ `f64` exact-integer ceiling. Using `f64` FFT gives exact integer scores without the risk of a nonzero mismatch wrapping around to $0$ modulo an NTT prime.

#### Worked Example

Match the pattern $P = \text{"a?b"}$ inside the text $T = \text{"caabb"}$ using `'a'` $\mapsto 1$, `'b'` $\mapsto 2$, `'c'` $\mapsto 3$, and `'?'` $\mapsto 0$:

- $T = [3, 1, 1, 2, 2]$ ($n = 5$), so $T^2 = [9, 1, 1, 4, 4]$.
- $P = [1, 0, 2]$ ($m = 3$), so $P^{\text{rev}} = [2, 0, 1]$ and $(P^2)^{\text{rev}} = [4, 0, 1]$.
- Constant term: $K = \sum_{j=0}^{2} P[j]^3 = 1^3 + 0^3 + 2^3 = 9$.

The valid starting indices are $i \in \{0, 1, 2\}$, which we read at convolution index $i + m - 1 = i + 2 \in \{2, 3, 4\}$.

Compute the two convolutions:

$$C_1 = T^2 * P^{\text{rev}} = [9, 1, 1, 4, 4] * [2, 0, 1] = [18,\, 2,\, \mathbf{11},\, \mathbf{9},\, \mathbf{9},\, 4,\, 4],$$

$$C_2 = T * (P^2)^{\text{rev}} = [3, 1, 1, 2, 2] * [4, 0, 1] = [12,\, 4,\, \mathbf{7},\, \mathbf{9},\, \mathbf{9},\, 2,\, 2].$$

For example, $C_1[2] = 9 \cdot 1 + 1 \cdot 0 + 1 \cdot 2 = 11$ and $C_2[3] = 1 \cdot 1 + 1 \cdot 0 + 2 \cdot 4 = 9$. Now evaluate $M(i) = C_1[i + 2] - 2\,C_2[i + 2] + 9$ at each alignment:

| Alignment $i$ | Window | $C_1[i+2]$ | $C_2[i+2]$ | $M(i) = C_1[i+2] - 2C_2[i+2] + 9$ | Result |
| :--- | :--- | :---: | :---: | :---: | :--- |
| $i = 0$ | `caa` | $11$ | $7$ | $11 - 14 + 9 = 6$ | Mismatch |
| $i = 1$ | `aab` | $9$ | $9$ | $9 - 18 + 9 = 0$ | Match |
| $i = 2$ | `abb` | $9$ | $9$ | $9 - 18 + 9 = 0$ | Match |

As a direct check at $i = 0$: $(3 - 1)^2 \cdot 1 + (1 - 0)^2 \cdot 0 + (1 - 2)^2 \cdot 2 = 4 + 0 + 2 = 6$. At index $1$ (`"aab"`), the score drops to exactly $0$ with `'?'` matching `'a'`, and at index $2$ (`"abb"`) it hits $0$ again with `'?'` matching `'b'`.

In Rust, given a `convolve` helper returning exact rounded integers:

```rust
fn wildcard_matches(text: &[i64], pat: &[i64]) -> Vec<usize> {
    let (n, m) = (text.len(), pat.len());
    if m == 0 || m > n {
        return vec![];
    }

    let t2: Vec<i64> = text.iter().map(|&x| x * x).collect();
    let p_rev: Vec<i64> = pat.iter().rev().copied().collect();
    let p2_rev: Vec<i64> = pat.iter().rev().map(|&x| x * x).collect();
    let p3_sum: i64 = pat.iter().map(|&x| x * x * x).sum();

    let c1 = convolve(&t2, &p_rev);
    let c2 = convolve(text, &p2_rev);

    (0..=n - m)
        .filter(|&i| c1[i + m - 1] - 2 * c2[i + m - 1] + p3_sum == 0)
        .collect()
}
```

<!-- PAGE 14 -->

### Self-Referencing Convolutions: Divide-and-Conquer FFT

Some dynamic programming recurrences have the exact index-sum shape of a convolution, except the unknown sequence appears on both sides of the equation:

$$f(i) = \sum_{k=1}^{i} f(i - k) \cdot g(k) = \sum_{j=0}^{i-1} f(j) \cdot g(i - j), \qquad i = 1, \dots, n,$$

where $f(0)$ and $g(1), \dots, g(n)$ are given.

You cannot solve this with a single FFT. A standard FFT requires both input arrays to be completely known before the transform starts, whereas here $f(i)$ depends on $f(0), f(1), \dots, f(i - 1)$. Evaluating the sum directly takes $O(n^2)$ time. **Divide-and-conquer FFT** (often called **CDQ divide-and-conquer** in competitive programming) computes all $n$ terms in $O(n \log^2 n)$.

#### The Recursive Pattern: Left, Cross, Right

Initialize $f = [f(0), 0, 0, \dots, 0]$ of length $n + 1$, and define a recursive procedure `solve(l, r)` on an inclusive range $[l, r]$ with the following invariant:

- **Precondition:** Before `solve(l, r)` starts, every $f[i]$ for $i \in [l, r]$ already contains all contributions from indices $j < l$ (plus the base value $f(0)$ when $i = 0$).
- **Postcondition:** When `solve(l, r)` finishes, every $f[i]$ for $i \in [l, r]$ is finalized.

The algorithm follows an **in-order traversal** of the recursion tree:

1. **Base case ($l = r$).** Every index $j < l$ has already contributed to $f[l]$. Since the recurrence only sums over $j < l$, $f[l]$ is complete; return.
2. **Solve the left half.** Set $\text{mid} = \lfloor (l + r) / 2 \rfloor$ and call `solve(l, mid)`. By the postcondition, the slice `f[l..=mid]` is now finalized.
3. **Push left onto right.** Every index $i \in [\text{mid} + 1, r]$ still needs the cross-terms from $j \in [l, \text{mid}]$:

$$\Delta[i] = \sum_{j = l}^{\text{mid}} f(j) \cdot g(i - j).$$

Because `f[l..=mid]` is finalized and the difference $k = i - j$ always lies in $[1, r - l]$, this is an ordinary convolution of two known slices:

- $a[p] = f[l + p]$ for $0 \le p \le \text{mid} - l$ (the slice `f[l..=mid]`),
- $b[q] = g[q + 1]$ for $0 \le q \le r - l - 1$ (the slice `g[1..=r - l]`).

In their convolution $c = a * b$, entry $s$ equals

$$c[s] = \sum_{p + q = s} f(l + p) \cdot g(q + 1).$$

The sum of the indices inside $f$ and $g$ is $i = (l + p) + (q + 1) = l + 1 + s$, so $s = i - l - 1$. For every $i \in [\text{mid} + 1, r]$, add $c[i - l - 1]$ into $f[i]$. (Other entries of $c$ correspond to targets $i \le \text{mid}$ or $i > r$ and are ignored.)
4. **Solve the right half.** Now every $j \le \text{mid}$ has contributed to every $i \in [\text{mid} + 1, r]$, satisfying the precondition for `solve(mid + 1, r)`. Call `solve(mid + 1, r)` to finalize the right half.

#### Correctness and Complexity

**Why every term is counted once.** Consider any pair $(j, i)$ with $0 \le j < i \le n$. In the binary recursion tree, leaves $j$ and $i$ have a unique lowest common ancestor $[l, r]$, where $j \in [l, \text{mid}]$ and $i \in [\text{mid} + 1, r]$. At that exact node, the in-order traversal guarantees that `solve(l, mid)` has already finalized $f(j)$, the cross-convolution adds $f(j) \cdot g(i - j)$ to $f[i]$, and `solve(mid + 1, r)` has not yet reached leaf $i$. No other node splits $j$ and $i$, so every dependency is applied once and only once, in valid causal order.

**Why it runs in $O(n \log^2 n)$.** On a range of length $L = r - l + 1$, the slices $a$ and $b$ have lengths $\lceil L / 2 \rceil$ and $L - 1$, so the single convolution costs $O(L \log L)$. The runtime satisfies

$$T(n) = 2\,T(n / 2) + O(n \log n).$$

At recursion depth $d$, there are $2^d$ subproblems of size $O(n / 2^d)$, costing $2^d \cdot O\!\left(\frac{n}{2^d} \log \frac{n}{2^d}\right) = O(n \log n)$ in total. Summing across all $\log_2 n$ depths gives $O(n \log^2 n)$.

#### Worked Example

Compute $f(0), \dots, f(3)$ for $f(0) = 1$ and $g = [0, 1, 2, 1]$ (meaning $g(1) = 1$, $g(2) = 2$, $g(3) = 1$). Start with $f = [1, 0, 0, 0]$ and call `solve(0, 3)` ($\text{mid} = 1$):

1. **Solve left half `solve(0, 1)` ($\text{mid} = 0$).**
   - `solve(0, 0)` hits the base case, finalizing $f(0) = 1$.
   - Convolve $f[0..0] = [1]$ with $g[1..1] = [1]$ to get $c = [1]$. For $i = 1$, $s = 1 - 0 - 1 = 0$, so $f[1] \mathrel{+}= c[0] = 1$.
   - `solve(1, 1)` hits the base case, finalizing $f(1) = 1$.
   - State of $f$: $[\mathbf{1}, \mathbf{1}, 0, 0]$ (bold entries are finalized).

2. **Push $[0, 1]$ onto $[2, 3]$.**
   - Convolve finalized $a = f[0..1] = [1, 1]$ with $b = g[1..3] = [1, 2, 1]$:

$$c = [1, 1] * [1, 2, 1] = [1,\, \mathbf{3},\, \mathbf{3},\, 1].$$

   - Read $s = i - l - 1 = i - 1$ for $i \in \{2, 3\}$:
     - $i = 2$: $f[2] \mathrel{+}= c[1] = 1 \cdot 2 + 1 \cdot 1 = 3$, delivering $f(0)g(2) + f(1)g(1)$.
     - $i = 3$: $f[3] \mathrel{+}= c[2] = 1 \cdot 1 + 1 \cdot 2 = 3$, delivering $f(0)g(3) + f(1)g(2)$.
   - State of $f$: $[\mathbf{1}, \mathbf{1}, 3, 3]$. Both right-half entries now hold all cross-terms from $[0, 1]$; $f[3]$ is only missing the internal term $f(2)g(1)$.

3. **Solve right half `solve(2, 3)` ($\text{mid} = 2$).**
   - `solve(2, 2)` hits the base case, finalizing $f(2) = 3$.
   - Convolve $f[2..2] = [3]$ with $g[1..1] = [1]$ to get $c = [3]$. For $i = 3$, $s = 3 - 2 - 1 = 0$, so $f[3] \mathrel{+}= c[0] = 3$, giving $f[3] = 3 + 3 = 6$.
   - `solve(3, 3)` hits the base case, finalizing $f(3) = 6$.

The completed array is $f = [1, 1, 3, 6]$, matching the direct recurrence:

- $f(2) = f(0)g(2) + f(1)g(1) = 1 \cdot 2 + 1 \cdot 1 = 3$,
- $f(3) = f(0)g(3) + f(1)g(2) + f(2)g(1) = 1 \cdot 1 + 1 \cdot 2 + 3 \cdot 1 = 6$.

#### Implementation in Rust

Given an exact modular convolution helper `convolve_mod` (built on NTT), the entire divide-and-conquer engine takes about 15 lines:

```rust
fn cdq(l: usize, r: usize, f: &mut [i64], g: &[i64], modulus: i64) {
    if l == r {
        // All contributions j < l are now accumulated in f[l].
        // Any per-index post-processing (e.g., dividing by l) goes here.
        return;
    }
    let mid = l + (r - l) / 2;

    // 1. Finalize [l, mid]
    cdq(l, mid, f, g, modulus);

    // 2. Push contributions from [l, mid] onto [mid + 1, r]
    let a = &f[l..=mid];
    let b = &g[1..=r - l];
    let c = convolve_mod(a, b, modulus);

    for i in (mid + 1)..=r {
        f[i] = (f[i] + c[i - l - 1]) % modulus;
    }

    // 3. Finalize [mid + 1, r]
    cdq(mid + 1, r, f, g, modulus);
}
```

Notice the comment in the `l == r` branch. Even though purely linear recurrences like $f(i) = \sum_{k=1}^{i} f(i - k) g(k)$ can also be solved in $O(n \log n)$ via formal power series inversion, CDQ remains the standard workhorse because it adapts immediately to per-index transformations. If a recurrence applies a factor or nonlinear function once the sum is complete—such as $f(i) = \frac{1}{i} \sum_{k=1}^{i} f(i - k) g(k)$ or $f(i) = h\!\left(i, \sum_{k=1}^{i} f(i - k) g(k)\right)$—you simply apply it at the base case `l == r`, before `f[l]` is ever read by a later convolution.
