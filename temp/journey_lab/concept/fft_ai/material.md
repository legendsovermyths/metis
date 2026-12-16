# Cracking the Black Box: The Math and Mechanics of FFT and NTT

<!-- PAGE 1 -->

## The Two Faces of a Polynomial

### Coefficient Form vs. Point-Value Form

When you write a polynomial in code, you almost always store it as an array of coefficients. That array feels like the polynomial itself. In reality, it is just one way to describe it.

The core idea behind FFT starts with a change of representation. A polynomial has two distinct faces. Multiplication is slow in one and trivial in the other.

#### Face 1: Coefficient Form

A polynomial $P(x)$ of degree $d$ is written as

$$P(x) = a_0 + a_1 x + a_2 x^2 + \dots + a_d x^d = \sum_{k=0}^{d} a_k x^k$$

where $a_d \neq 0$. We store it as a vector of $d + 1$ numbers: $(a_0, a_1, \dots, a_d)$.

Now suppose we want to multiply two polynomials: $A(x)$ of degree $d_A$ and $B(x)$ of degree $d_B$. Their product $C(x) = A(x)B(x)$ has degree $d_A + d_B$.

When you expand the product, every term $a_i x^i$ multiplies every term $b_j x^j$ to contribute $a_i b_j$ to the $x^{i+j}$ term. Collecting all pairs whose exponents sum to $k$ gives the $k$-th coefficient of $C$:

$$c_k = \sum_{i + j = k} a_i b_j$$

In code, this is schoolbook multiplication—a nested loop that pairs every element of `a` with every element of `b`:

```rust
let mut c = vec![0; a.len() + b.len() - 1];
for i in 0..a.len() {
    for j in 0..b.len() {
        c[i + j] += a[i] * b[j];
    }
}
```

If both inputs have length $n$ (degree less than $n$), the inner line executes $n^2$ times. Cross-term accumulation forces coefficient multiplication into $O(n^2)$ time.

#### Face 2: Point-Value Form

Instead of listing coefficients, we can describe a degree-$d$ polynomial by evaluating it at $d + 1$ distinct inputs $x_0, x_1, \dots, x_d$. This gives a set of $d + 1$ coordinate pairs:

$$\{(x_0, y_0), (x_1, y_1), \dots, (x_d, y_d)\}, \quad \text{where } y_k = P(x_k)$$

You already know the low-degree cases. Two distinct points pin down a line (degree $1$). Three distinct points pin down a parabola (degree $2$). In general, a fundamental theorem guarantees this works for any degree $d$.

**Uniqueness of Point-Value Form.** Given any $d + 1$ distinct values $x_0, x_1, \dots, x_d$ and any target values $y_0, y_1, \dots, y_d$, there exists **exactly one** polynomial $P(x)$ of degree at most $d$ such that $P(x_k) = y_k$ for all $k$.

Both halves of this claim are short to prove:

1. **Uniqueness:** Suppose two polynomials $P(x)$ and $Q(x)$, each of degree at most $d$, agree at all $d + 1$ points. Define their difference $D(x) = P(x) - Q(x)$. Then $\deg(D) \le d$, yet $D(x_k) = 0$ at $d + 1$ distinct points. A nonzero polynomial of degree at most $d$ can have at most $d$ roots. Therefore, $D(x)$ must be identically zero, which means $P(x) = Q(x)$.
2. **Existence:** We can construct $P(x)$ directly using Lagrange interpolation:

$$P(x) = \sum_{k=0}^{d} y_k \prod_{\substack{j=0 \\ j \neq k}}^{d} \frac{x - x_j}{x_k - x_j}$$

Since the $x$-values are distinct, no denominator is zero. For each $k$, the product is a degree-$d$ polynomial that equals $1$ at $x = x_k$ and $0$ at every other $x_j$. Multiplying by $y_k$ and summing hits every target point exactly.

So a degree-$d$ polynomial is completely captured by either its $d + 1$ coefficients or its values at any $d + 1$ distinct points. No information is lost in switching between them.

#### Why Point-Value Form Makes Multiplication $O(n)$

Now watch what happens to $C(x) = A(x)B(x)$ in point-value form.

The product $C(x)$ has degree $d_A + d_B$, so uniquely pinning it down requires at least $n = d_A + d_B + 1$ distinct points. (Notice that we evaluate $A$ and $B$ at $n$ points—more than the $d_A + 1$ or $d_B + 1$ points each needs individually—so we have enough points left to specify their higher-degree product.)

The key requirement is that we evaluate $A$ and $B$ at the **exact same** $n$ distinct points $x_0, x_1, \dots, x_{n-1}$. Once we have $a\_\text{vals}[k] = A(x_k)$ and $b\_\text{vals}[k] = B(x_k)$, the value of $C$ at $x_k$ is just their product:

$$C(x_k) = A(x_k) \cdot B(x_k)$$

Every cross-term vanishes. The nested loop collapses into a single linear pass:

```rust
let mut c_vals = vec![0; n];
for k in 0..n {
    c_vals[k] = a_vals[k] * b_vals[k];
}
```

Multiplying $n$ pairs of $y$-coordinates takes strictly $O(n)$ time.

#### A Concrete Example

Let $A(x) = 1 + 2x$ and $B(x) = 3 + x$. Both have degree $1$, so their product $C(x) = A(x)B(x)$ has degree $1 + 1 = 2$.

First, multiply them in coefficient form:

- $c_0 = a_0 b_0 = 1 \cdot 3 = 3$
- $c_1 = a_0 b_1 + a_1 b_0 = 1 \cdot 1 + 2 \cdot 3 = 7$
- $c_2 = a_1 b_1 = 2 \cdot 1 = 2$

So $C(x) = 3 + 7x + 2x^2$.

Now repeat the multiplication in point-value form. Because $\deg(C) = 2$, we need $2 + 1 = 3$ distinct shared $x$-values. Pick $x = 0, 1, 2$.

Evaluate $A(x) = 1 + 2x$:

- $A(0) = 1 + 2(0) = 1$
- $A(1) = 1 + 2(1) = 3$
- $A(2) = 1 + 2(2) = 5$

Evaluate $B(x) = 3 + x$ at the same points:

- $B(0) = 3 + 0 = 3$
- $B(1) = 3 + 1 = 4$
- $B(2) = 3 + 2 = 5$

We now have the point-value vectors $(1, 3, 5)$ for $A$ and $(3, 4, 5)$ for $B$. Multiply them index by index:

- $C(0) = 1 \cdot 3 = 3$
- $C(1) = 3 \cdot 4 = 12$
- $C(2) = 5 \cdot 5 = 25$

This gives $(3, 12, 25)$ at $x = (0, 1, 2)$. Check those values against our exact polynomial $C(x) = 3 + 7x + 2x^2$:

- $C(0) = 3 + 7(0) + 2(0)^2 = 3$
- $C(1) = 3 + 7(1) + 2(1)^2 = 12$
- $C(2) = 3 + 7(2) + 2(2)^2 = 3 + 14 + 8 = 25$

Every coordinate matches. By the uniqueness theorem, $3 + 7x + 2x^2$ is the only polynomial of degree at most $2$ that passes through $(0, 3)$, $(1, 12)$, and $(2, 25)$.

#### The Three-Step Blueprint

Here is the trade-off between the two representations for polynomials of size $n$:

| Operation | Coefficient Form | Point-Value Form (shared $x$-values) |
| :--- | :--- | :--- |
| Addition | $O(n)$ | $O(n)$ |
| Multiplication | $O(n^2)$ | $O(n)$ |

This suggests a clean detour for multiplying polynomials given in coefficient form:

1. **Evaluate:** Convert $A$ and $B$ from coefficients to point-values at $n$ shared points.
2. **Multiply:** Compute $C(x_k) = A(x_k) B(x_k)$ for all $k$ in $O(n)$ time.
3. **Interpolate:** Convert $C$'s point-values back into coefficients.

The middle step is already linear. Whether this detour beats $O(n^2)$ depends entirely on how fast we can run Steps 1 and 3.

<!-- PAGE 2 -->

### The Real Bottleneck: Choosing the Evaluation Points

In the three-step blueprint, the middle step—pointwise multiplication—already takes $O(n)$ time. Speeding up polynomial multiplication therefore reduces entirely to Steps 1 and 3: evaluating from coefficients to point-values, and interpolating back.

If either conversion takes $\Omega(n^2)$ time, the whole detour gains nothing. We might as well run the schoolbook nested loop and call it a day. To beat $O(n^2)$, both evaluation and interpolation must run in subquadratic time.

#### Why Arbitrary Points Keep Us Stuck at $O(n^2)$

Start with Step 1. Suppose we have a polynomial of length $n$ (degree at most $n - 1$):

$$P(x) = a_0 + a_1 x + a_2 x^2 + \dots + a_{n-1} x^{n-1}$$

How fast can we evaluate $P(x)$ at a single point $x$? Computing each power $x^k$ from scratch wastes work. The standard optimal method for one arbitrary point is **Horner's method**, which factors $x$ out repeatedly from the inside out:

$$P(x) = a_0 + x\bigl(a_1 + x\bigl(a_2 + \dots + x(a_{n-2} + x \cdot a_{n-1})\dots\bigr)\bigr)$$

We start with the leading coefficient $a_{n-1}$, then repeatedly multiply by $x$ and add the next coefficient down to $a_0$. In Rust:

```rust
fn eval_horner(coeffs: &[i64], x: i64) -> i64 {
    let mut acc = *coeffs.last().unwrap_or(&0);
    for &c in coeffs.iter().rev().skip(1) {
        acc = acc * x + c;
    }
    acc
}
```

The loop runs $n - 1$ times, performing exactly $n - 1$ multiplications and $n - 1$ additions. That is $\Theta(n)$ work for one point—and you cannot do better for an isolated evaluation, because you must at least read all $n$ coefficients.

Now evaluate $P(x)$ at $n$ arbitrary distinct points $x_0, x_1, \dots, x_{n-1}$:

```rust
let ys: Vec<i64> = xs.iter().map(|&x| eval_horner(&coeffs, x)).collect();
```

Calling a $\Theta(n)$ routine $n$ times executes $n(n - 1)$ multiplications and $n(n - 1)$ additions. That is strictly $\Theta(n^2)$ time.

Step 3 fares no better. Converting $n$ arbitrary point-values back into coefficients using the Lagrange interpolation formula also takes $\Theta(n^2)$ arithmetic operations.

Put all three steps together, and the total runtime is

$$O(n^2) + O(n) + O(n^2) = O(n^2)$$

With arbitrary points, our clever detour does asymptotically the same work as schoolbook multiplication, only with more machinery.

#### Watching the Wasted Work on a Concrete Example

To see why Horner's method cannot break the $O(n^2)$ barrier on arbitrary points, evaluate

$$P(x) = 2 + 3x + x^2 + 4x^3$$

at four arbitrary points: $x \in \{1, 2, 3, 5\}$.

Rewrite $P(x)$ in Horner's nested form:

$$P(x) = 2 + x\bigl(3 + x(1 + 4x)\bigr)$$

Now trace all four evaluations step by step, starting from $a_3 = 4$:

- **$x = 1$:** $4 \xrightarrow{\cdot 1 + 1} 5 \xrightarrow{\cdot 1 + 3} 8 \xrightarrow{\cdot 1 + 2} 10$
- **$x = 2$:** $4 \xrightarrow{\cdot 2 + 1} 9 \xrightarrow{\cdot 2 + 3} 21 \xrightarrow{\cdot 2 + 2} 44$
- **$x = 3$:** $4 \xrightarrow{\cdot 3 + 1} 13 \xrightarrow{\cdot 3 + 3} 42 \xrightarrow{\cdot 3 + 2} 128$
- **$x = 5$:** $4 \xrightarrow{\cdot 5 + 1} 21 \xrightarrow{\cdot 5 + 3} 108 \xrightarrow{\cdot 5 + 2} 542$

Put the powers, weighted terms, and Horner intermediates side by side:

| Point $x$ | Powers $(x, x^2, x^3)$ | Terms $(2, 3x, x^2, 4x^3)$ | Horner intermediates | $P(x)$ |
| :---: | :---: | :---: | :---: | :---: |
| $1$ | $(1, 1, 1)$ | $(2, 3, 1, 4)$ | $4 \to 5 \to 8 \to 10$ | $10$ |
| $2$ | $(2, 4, 8)$ | $(2, 6, 4, 32)$ | $4 \to 9 \to 21 \to 44$ | $44$ |
| $3$ | $(3, 9, 27)$ | $(2, 9, 9, 108)$ | $4 \to 13 \to 42 \to 128$ | $128$ |
| $5$ | $(5, 25, 125)$ | $(2, 15, 25, 500)$ | $4 \to 21 \to 108 \to 542$ | $542$ |

Look across the rows. Every evaluation is an island.

Computing $P(1)$, $P(2)$, and $P(3)$ gives you zero shortcuts for computing $P(5)$. None of the powers $x, x^2, x^3$ repeat from one row to the next. Even when an intermediate number happens to match—like $21$ appearing at step 2 for $x = 2$ and step 1 for $x = 5$—that is a numeric coincidence for these particular coefficients, not a structural relationship you can exploit in general.

Across the four points, Horner's method pays full price every time: $4 \times 3 = 12$ multiplications and $12$ additions, with zero shared work.

#### Our One Degree of Freedom

If each point costs $\Theta(n)$ work, evaluating at $n$ points seems doomed to take $\Theta(n^2)$ time. That conclusion hides one quiet assumption: that someone else is choosing $x_0, x_1, \dots, x_{n-1}$ for us.

Nobody is.

In polynomial multiplication, the caller hands us coefficient arrays and expects a coefficient array back. Point-value form is strictly an internal workspace. Recall the only constraints the evaluation points must satisfy:

1. All $n$ points must be distinct.
2. $A$, $B$, and $C$ must be evaluated at the same $n$ points.

Everything else is up to us. **Choosing the $n$ evaluation points is our one degree of freedom.**

This completely reframes the problem. We do not need a faster way to evaluate $P(x)$ at arbitrary numbers like $\{1, 2, 3, 5\}$. We need to engineer a special set of $n$ distinct points whose evaluations **overlap heavily**, so the arithmetic done for one point pays for others at the same time.

Look back at what made the rows of our table independent: the coefficients are fixed by the input, so the only way two distinct points $x_i$ and $x_j$ can share computation is if their **powers** are algebraically linked. When distinct points share powers or cancel cleanly, sub-expressions computed once can be reused across multiple outputs.

That is what we are hunting for: a set of $n$ distinct points with deep **algebraic symmetry**. As we will see next, the simplest symmetry immediately cuts our work in half—and reveals the exact obstacle that forces us off the real number line.

<!-- PAGE 3 -->

## Why Roots of Unity Are the Trick

### Exploiting Parity with Opposite Pairs

What is the simplest way to make two distinct numbers share powers?

Pick a number $x$ and its negative, $-x$ (with $x \neq 0$). Their powers are tightly linked by parity:

- Every **even** power is identical: $(-x)^{2k} = x^{2k}$.
- Every **odd** power simply flips sign: $(-x)^{2k+1} = -x^{2k+1}$.

Instead of choosing $n$ unrelated points, assume $n$ is even (we can always append a zero leading coefficient if $n$ is odd) and choose $n/2$ **opposite pairs**:

$$\{x_0, -x_0,\; x_1, -x_1,\; \dots,\; x_{n/2 - 1}, -x_{n/2 - 1}\}$$

To keep all $n$ points distinct, none of the $x_k$ can be $0$, and no two pairs can share the same square ($x_j^2 \neq x_k^2$ for $j \neq k$).

#### Deriving the Even–Odd Split

Take any polynomial of length $n$ (degree at most $n - 1$):

$$P(x) = a_0 + a_1 x + a_2 x^2 + a_3 x^3 + \dots + a_{n-2} x^{n-2} + a_{n-1} x^{n-1}$$

Separate the terms by the parity of their index—even powers in the first group, odd powers in the second:

$$P(x) = \bigl(a_0 + a_2 x^2 + a_4 x^4 + \dots + a_{n-2} x^{n-2}\bigr) + \bigl(a_1 x + a_3 x^3 + a_5 x^5 + \dots + a_{n-1} x^{n-1}\bigr)$$

Now factor a single $x$ out of the odd group:

$$P(x) = \bigl(a_0 + a_2 (x^2) + \dots + a_{n-2} (x^2)^{n/2 - 1}\bigr) + x \cdot \bigl(a_1 + a_3 (x^2) + \dots + a_{n-1} (x^2)^{n/2 - 1}\bigr)$$

Both parenthesized expressions are polynomials in $x^2$, each of length $n/2$ (degree at most $n/2 - 1$). Give them names:

$$P_{\text{even}}(y) = a_0 + a_2 y + a_4 y^2 + \dots + a_{n-2} y^{n/2 - 1}$$

$$P_{\text{odd}}(y) = a_1 + a_3 y + a_5 y^2 + \dots + a_{n-1} y^{n/2 - 1}$$

Substituting $y = x^2$ gives our first identity:

$$P(x) = P_{\text{even}}(x^2) + x \cdot P_{\text{odd}}(x^2)$$

Now evaluate $P$ at $-x$. Because $(-x)^2 = x^2$, both half-size polynomials receive the exact same input $x^2$, and only the sign in front of $x$ changes:

$$P(-x) = P_{\text{even}}\bigl((-x)^2\bigr) + (-x) \cdot P_{\text{odd}}\bigl((-x)^2\bigr) = P_{\text{even}}(x^2) - x \cdot P_{\text{odd}}(x^2)$$

Look at what these two equations just did to our problem:

- **Before:** evaluate $1$ polynomial of size $n$ at $n$ points $\{\pm x_0, \dots, \pm x_{n/2 - 1}\}$.
- **After:** evaluate $2$ polynomials ($P_{\text{even}}$ and $P_{\text{odd}}$) of size $n/2$ at only $n/2$ squared points $\{x_0^2, x_1^2, \dots, x_{n/2 - 1}^2\}$.

Once we have $u_k = P_{\text{even}}(x_k^2)$ and $v_k = P_{\text{odd}}(x_k^2)$ for each $k \in \{0, \dots, n/2 - 1\}$, recovering both $P(x_k)$ and $P(-x_k)$ takes just one multiplication, one addition, and one subtraction:

$$t_k = x_k \cdot v_k, \qquad P(x_k) = u_k + t_k, \qquad P(-x_k) = u_k - t_k$$

Across all $n/2$ pairs, the combine step takes $O(n)$ time.

If we could repeat this same split recursively on $P_{\text{even}}$ and $P_{\text{odd}}$, our runtime would satisfy

$$T(n) = 2T(n/2) + O(n) = O(n \log n)$$

That is the exact speedup we are chasing. Now let us try to run it on a real example and see where the wheels come off.

#### Tracing the Split—and the Stall—on a Concrete Example

Consider the degree-$3$ polynomial ($n = 4$):

$$P(x) = 1 + 2x + 3x^2 + 4x^3$$

Evaluate it at two real opposite pairs: $x \in \{1, -1, 2, -2\}$.

**Level 0 (size $n = 4$).** Split $P(x)$ into its even-indexed and odd-indexed terms:

$$P_{\text{even}}(y) = 1 + 3y, \qquad P_{\text{odd}}(y) = 2 + 4y$$

Squaring collapses our four points into two:

$$1^2 = (-1)^2 = 1, \qquad 2^2 = (-2)^2 = 4$$

So Level 1 only needs to evaluate $P_{\text{even}}(y)$ and $P_{\text{odd}}(y)$ at $y \in \{1, 4\}$:

| Squared point $y$ | $P_{\text{even}}(y) = 1 + 3y$ | $P_{\text{odd}}(y) = 2 + 4y$ |
| :---: | :---: | :---: |
| $1$ | $1 + 3(1) = 4$ | $2 + 4(1) = 6$ |
| $4$ | $1 + 3(4) = 13$ | $2 + 4(4) = 18$ |

Combining these at Level 0 produces all four outputs immediately:

- $P(1) = P_{\text{even}}(1) + 1 \cdot P_{\text{odd}}(1) = 4 + 6 = 10$
- $P(-1) = P_{\text{even}}(1) - 1 \cdot P_{\text{odd}}(1) = 4 - 6 = -2$
- $P(2) = P_{\text{even}}(4) + 2 \cdot P_{\text{odd}}(4) = 13 + 2(18) = 49$
- $P(-2) = P_{\text{even}}(4) - 2 \cdot P_{\text{odd}}(4) = 13 - 2(18) = -23$

A quick direct check confirms every value: $P(1) = 1 + 2 + 3 + 4 = 10$, $P(-1) = 1 - 2 + 3 - 4 = -2$, $P(2) = 1 + 4 + 12 + 32 = 49$, and $P(-2) = 1 - 4 + 12 - 32 = -23$.

So far, the trick worked cleanly. Now try to recurse.

**Level 1 (size $n/2 = 2$).** We need to evaluate $P_{\text{even}}(y) = 1 + 3y$ and $P_{\text{odd}}(y) = 2 + 4y$ at the new point set:

$$y \in \{1, 4\}$$

To split $P_{\text{even}}$ and $P_{\text{odd}}$ again by parity, the points in $\{1, 4\}$ must themselves come in opposite pairs. That would require $4 = -1$.

They are not negatives of each other. If you try to square them anyway, you get $\{1^2, 4^2\} = \{1, 16\}$—still two distinct points, with zero overlap. The parity trick no longer applies, and we are forced back to evaluating at $y = 1$ and $y = 4$ separately.

#### Why the Real Number Line Breaks the Recursion

Did we simply pick a bad starting set when we chose $\{1, -1, 2, -2\}$? Could a cleverer set of real numbers keep the opposite pairs alive at Level 1?

No. For **any** nonzero real number $x \in \mathbb{R}$, its square is strictly positive:

$$x^2 > 0$$

Therefore, after just a single level of squaring, every point in $\{x_0^2, x_1^2, \dots, x_{n/2 - 1}^2\}$ is strictly positive. Two positive real numbers can never form an opposite pair: if $u > 0$ and $v > 0$, then $u + v > 0$, so $u \neq -v$.

Nor can $x = 0$ rescue us: since $-0 = 0$, zero cannot pair with a distinct negative to form two different points, and even if you handled $0$ as a special case, all remaining squared points would still be strictly positive.

On the real line, the recursion dies after **one** step. Doing one level of the parity split and then falling back to Horner's method reduces the work from $\Theta(n^2)$ to

$$2 \cdot \Theta\!\left((n/2)^2\right) + O(n) = \frac{1}{2}\,\Theta(n^2) + O(n) = \Theta(n^2)$$

That buys only a constant factor of $2$, not $O(n \log n)$.

Look back at what Level 1 in our $n = 4$ example actually needed. For the squared set to remain an opposite pair, it needed to be something like $\{1, -1\}$ instead of $\{1, 4\}$. Working backward, our starting set had to contain numbers whose square is $+1$ **and** numbers whose square is $-1$.

Real numbers forbid $x^2 = -1$. To keep opposite pairs alive across every level of a recursion tree of depth $\log_2 n$, we have to leave the real line behind.

<!-- PAGE 4 -->

### Keeping the Recursion Alive with $n$-th Roots of Unity

To see which complex numbers keep the parity split alive at every depth, work backward from the bottom of the recursion tree.

Assume $n$ is a power of two, since each recursive step halves the number of points. At the base case ($n = 1$), we only need a single nonzero point. Pick the simplest one: $\{1\}$.

Now climb upward, taking square roots at every level:

- **Size $1$:** $\{1\}$.
- **Size $2$:** Which numbers square to $1$? Exactly $\{1, -1\}$—an opposite pair.
- **Size $4$:** Which numbers square to $1$ or $-1$?
  - $z^2 = 1$ gives $1$ and $-1$.
  - $z^2 = -1$ gives $i$ and $-i$.
  - Together: $\{1, i, -1, -i\}$. Notice that they still form opposite pairs—$(1, -1)$ and $(i, -i)$—and every single one satisfies $z^4 = 1$.
- **Size $8$:** We need the numbers whose squares land in $\{1, i, -1, -i\}$. Squaring them once lands on solutions to $z^4 = 1$, so they must solve $(z^2)^4 = z^8 = 1$.

At general size $n$, reversing $\log_2 n$ squarings from $\{1\}$ always leads to the exact same family of numbers: the complex solutions to

$$z^n = 1$$

These $n$ numbers are the **$n$-th roots of unity**. Every one of them lies on the unit circle in the complex plane, and together they give us the exact self-similarity the real line lacked.

#### Geometry on the Unit Circle

Recall Euler's formula: for any real angle $\theta$,

$$e^{i\theta} = \cos\theta + i\sin\theta$$

Geometrically, $e^{i\theta}$ is the point on the **unit circle** (radius $1$, centered at the origin) at angle $\theta$ radians counterclockwise from the positive real axis.

Multiplication on the unit circle is pure rotation—multiplying two points simply adds their angles:

$$e^{i\alpha} \cdot e^{i\beta} = e^{i(\alpha + \beta)}$$

In particular, raising $e^{i\theta}$ to an integer power $k$ multiplies its angle by $k$, and **squaring** a point on the unit circle simply **doubles its angle**.

For any positive integer $n$, define the **principal $n$-th root of unity** as

$$\omega_n = e^{2\pi i / n} = \cos\!\left(\frac{2\pi}{n}\right) + i\sin\!\left(\frac{2\pi}{n}\right)$$

Geometrically, $\omega_n$ sits on the unit circle at angle $2\pi / n$—one $n$-th of a full turn counterclockwise from $1$. Its first $n$ powers step evenly around the circle:

$$\omega_n^k = e^{2\pi i k / n} = \cos\!\left(\frac{2\pi k}{n}\right) + i\sin\!\left(\frac{2\pi k}{n}\right), \qquad k = 0, 1, \dots, n - 1$$

These $n$ powers are **all** the $n$-th roots of unity:

1. **Each solves $z^n = 1$:**
   $$(\omega_n^k)^n = e^{2\pi i k} = \cos(2\pi k) + i\sin(2\pi k) = 1$$
2. **All $n$ points are distinct:** As $k$ runs from $0$ to $n - 1$, the angles $2\pi k / n$ strictly increase across $[0, 2\pi)$, marking the $n$ vertices of a regular $n$-gon inscribed in the unit circle. Because the degree-$n$ polynomial $z^n - 1$ can have at most $n$ roots in $\mathbb{C}$, no other solutions exist.

Also note that powers of $\omega_n$ wrap around modulo $n$: for any integer $k$,

$$\omega_n^{k + n} = \omega_n^k \cdot \omega_n^n = \omega_n^k \cdot 1 = \omega_n^k$$

Two simple theorems follow immediately from this geometry, and they are the entire structural engine behind the Fast Fourier Transform.

#### Property 1: The Negation Property

**Theorem (Negation Property).** *Let $n \ge 2$ be even. For every integer $k$,*

$$\omega_n^{k + n/2} = -\omega_n^k$$

**Proof.** First evaluate $\omega_n^{n/2}$ directly from the definition:

$$\omega_n^{n/2} = e^{2\pi i (n/2) / n} = e^{i\pi} = \cos\pi + i\sin\pi = -1$$

Now factor the exponent:

$$\omega_n^{k + n/2} = \omega_n^k \cdot \omega_n^{n/2} = \omega_n^k \cdot (-1) = -\omega_n^k \qquad \blacksquare$$

Geometrically, advancing by $n/2$ steps around an $n$-gon rotates by $\pi$ radians—half a full turn—landing on the diametrically opposite vertex across the origin.

This guarantees that for any even $n$, the $n$-th roots of unity automatically partition into $n/2$ distinct opposite pairs:

$$\bigl(\omega_n^0,\; -\omega_n^0\bigr),\quad \bigl(\omega_n^1,\; -\omega_n^1\bigr),\quad \dots,\quad \bigl(\omega_n^{n/2 - 1},\; -\omega_n^{n/2 - 1}\bigr)$$

where $-\omega_n^k$ is simply $\omega_n^{k + n/2}$.

#### Property 2: The Halving Lemma

Opposite pairs alone only buy us one level of splitting, just as $\{\pm 1, \pm 2\}$ did on the real line. The real magic is what happens when we square the $n$-th roots of unity.

**Theorem (Halving Lemma).** *Let $n \ge 2$ be even. Squaring the $n$-th roots of unity produces the $(n/2)$-th roots of unity, with each $(n/2)$-th root appearing exactly twice. Specifically, for every integer $k$,*

$$(\omega_n^k)^2 = \omega_{n/2}^k$$

**Proof.** Expand the square using exponent rules:

$$(\omega_n^k)^2 = \left(e^{2\pi i k / n}\right)^2 = e^{2\pi i (2k) / n} = e^{2\pi i k / (n/2)} = \omega_{n/2}^k$$

Now track the values as $k$ runs across all $n$ indices $0, 1, \dots, n - 1$:

- For $k \in \{0, 1, \dots, n/2 - 1\}$, the squares $(\omega_n^k)^2 = \omega_{n/2}^k$ sweep through all $n/2$ distinct $(n/2)$-th roots of unity once.
- For $k \in \{n/2, n/2 + 1, \dots, n - 1\}$, write $k = j + n/2$ with $j \in \{0, 1, \dots, n/2 - 1\}$. Using the Negation Property (or periodicity modulo $n/2$), we get:
  $$\left(\omega_n^{j + n/2}\right)^2 = \left(-\omega_n^j\right)^2 = (\omega_n^j)^2 = \omega_{n/2}^j$$
  This sweeps through the exact same $n/2$ roots a second time.

Thus the $n$ squares collapse onto the $n/2$ distinct $(n/2)$-th roots of unity, each hit by exactly one opposite pair $\omega_n^j$ and $\omega_n^{j + n/2}$. $\blacksquare$

Geometrically, squaring doubles every angle. The upper semicircle of angles in $[0, \pi)$ stretches out to cover the full circle $[0, 2\pi)$ once. The lower semicircle of angles in $[\pi, 2\pi)$ stretches to $[2\pi, 4\pi)$, wrapping directly on top of the exact same points a second time.

Put the two properties together, and the recursion never stalls. Start with $n = 2^m$ roots of unity. By the Negation Property, they come in opposite pairs. By the Halving Lemma, squaring them yields the $(n/2)$-th roots of unity—the exact same family at half the size. As long as the current size is still even, both properties apply again, all the way down to $n = 1$.

#### Walking Through the $8$-th Roots of Unity

Let us watch the entire cascade play out with concrete numbers for $n = 8$.

The principal $8$-th root of unity sits at $2\pi / 8 = \pi / 4$ radians ($45^\circ$):

$$\omega_8 = e^{i\pi / 4} = \cos\!\left(\frac{\pi}{4}\right) + i\sin\!\left(\frac{\pi}{4}\right) = \frac{\sqrt{2}}{2} + \frac{\sqrt{2}}{2}i$$

Stepping by $45^\circ$ at a time gives all eight $8$-th roots of unity:

| Index $k$ | Angle | Value of $\omega_8^k$ | Opposite partner $\omega_8^{k + 4}$ |
| :---: | :---: | :---: | :---: |
| $0$ | $0^\circ$ | $1$ | $\omega_8^4 = -1$ |
| $1$ | $45^\circ$ | $\frac{\sqrt{2}}{2} + \frac{\sqrt{2}}{2}i$ | $\omega_8^5 = -\frac{\sqrt{2}}{2} - \frac{\sqrt{2}}{2}i$ |
| $2$ | $90^\circ$ | $i$ | $\omega_8^6 = -i$ |
| $3$ | $135^\circ$ | $-\frac{\sqrt{2}}{2} + \frac{\sqrt{2}}{2}i$ | $\omega_8^7 = \frac{\sqrt{2}}{2} - \frac{\sqrt{2}}{2}i$ |

Every row is an opposite pair: $\omega_8^{k + 4} = -\omega_8^k$. Now square every level in turn.

**Level $0 \to$ Level $1$ ($n = 8 \to n = 4$).** Square each of the four opposite pairs explicitly:

- $(\omega_8^0)^2 = (\omega_8^4)^2 = (\pm 1)^2 = 1 = \omega_4^0$
- $(\omega_8^1)^2 = (\omega_8^5)^2 = \left(\frac{\sqrt{2}}{2} + \frac{\sqrt{2}}{2}i\right)^2 = \frac{1}{2} + i + \frac{1}{2}i^2 = \frac{1}{2} + i - \frac{1}{2} = i = \omega_4^1$
- $(\omega_8^2)^2 = (\omega_8^6)^2 = (\pm i)^2 = -1 = \omega_4^2$
- $(\omega_8^3)^2 = (\omega_8^7)^2 = \left(-\frac{\sqrt{2}}{2} + \frac{\sqrt{2}}{2}i\right)^2 = \frac{1}{2} - i + \frac{1}{2}i^2 = \frac{1}{2} - i - \frac{1}{2} = -i = \omega_4^3$

The eight points collapse cleanly onto the four $4$-th roots of unity:

$$\{1,\; i,\; -1,\; -i\}$$

Each root appears twice, and the set still splits into opposite pairs: $(1, -1)$ and $(i, -i)$.

**Level $1 \to$ Level $2$ ($n = 4 \to n = 2$).** Square the $4$-th roots of unity:

- $(\omega_4^0)^2 = (\omega_4^2)^2 = (\pm 1)^2 = 1 = \omega_2^0$
- $(\omega_4^1)^2 = (\omega_4^3)^2 = (\pm i)^2 = -1 = \omega_2^1$

The four points collapse onto the two $2$-nd roots of unity:

$$\{1,\; -1\}$$

Again, each value appears twice, and the remaining two points still form an opposite pair.

**Level $2 \to$ Level $3$ ($n = 2 \to n = 1$).** Square the $2$-nd roots of unity:

- $(\omega_2^0)^2 = (\omega_2^1)^2 = (\pm 1)^2 = 1 = \omega_1^0$

Both points collapse onto the single $1$-st root of unity:

$$\{1\}$$

Here is the full descent at a glance:

$$\underbrace{\left\{1,\; \tfrac{\sqrt{2}}{2}(1+i),\; i,\; \tfrac{\sqrt{2}}{2}(-1+i),\; -1,\; \tfrac{\sqrt{2}}{2}(-1-i),\; -i,\; \tfrac{\sqrt{2}}{2}(1-i)\right\}}_{n = 8} \xrightarrow{\;z^2\;} \underbrace{\{1,\; i,\; -1,\; -i\}}_{n = 4} \xrightarrow{\;z^2\;} \underbrace{\{1,\; -1\}}_{n = 2} \xrightarrow{\;z^2\;} \underbrace{\{1\}}_{n = 1}$$

Notice what happened to the $n = 4$ problem that broke on the real line earlier. Instead of $\{1, -1, 2, -2\}$ collapsing to $\{1, 4\}$ and stalling, the $4$-th roots of unity $\{1, i, -1, -i\}$ collapse to $\{1, -1\}$, and then straight down to $\{1\}$.

The point-selection problem is solved. With the $n$-th roots of unity in hand, we are ready to plug them into our even–odd polynomial split and assemble the full recursive FFT algorithm.

<!-- PAGE 5 -->

## The Divide-and-Conquer Engine: Recursive FFT

### The Cooley-Tukey Algorithm and Recurrence

Everything is now on the table: the even–odd split, the Negation Property, and the Halving Lemma. Putting them together gives the **Cooley-Tukey Fast Fourier Transform**—the divide-and-conquer algorithm that evaluates a polynomial at all $n$-th roots of unity in $O(n \log n)$ time.

#### Formalizing the Target: The Discrete Fourier Transform

Let $n$ be a power of two, and let

$$P(x) = \sum_{j=0}^{n-1} a_j x^j$$

be a polynomial of degree strictly less than $n$, stored as its coefficient vector $a = (a_0, a_1, \dots, a_{n-1})$.

The **Discrete Fourier Transform (DFT)** of $a$ is the vector $y = (y_0, y_1, \dots, y_{n-1})$ obtained by evaluating $P$ at every $n$-th root of unity:

$$y_k = P(\omega_n^k) = \sum_{j=0}^{n-1} a_j \omega_n^{jk}, \qquad k = 0, 1, \dots, n - 1$$

We write $y = \operatorname{DFT}_n(a)$. Computing this vector directly from the sum takes $O(n^2)$ operations. Now let us compute the exact same vector recursively.

#### Deriving the Combine Step

First handle the base case. When $n = 1$, $P(x) = a_0$ is a constant polynomial and the only $1$-st root of unity is $\omega_1^0 = 1$, so

$$\operatorname{DFT}_1(a_0) = (a_0)$$

Now suppose $n \ge 2$ is a power of two. Partition the coefficients of $P$ into two half-size polynomials of degree strictly less than $n/2$:

$$P_{\text{even}}(z) = a_0 + a_2 z + a_4 z^2 + \dots + a_{n-2} z^{n/2 - 1}$$

$$P_{\text{odd}}(z) = a_1 + a_3 z + a_5 z^2 + \dots + a_{n-1} z^{n/2 - 1}$$

As we established earlier, these satisfy the identity

$$P(x) = P_{\text{even}}(x^2) + x \cdot P_{\text{odd}}(x^2)$$

Instead of evaluating $P$ at all $n$ roots independently, pair index $k$ with its opposite partner $k + n/2$ for each $k \in \{0, 1, \dots, n/2 - 1\}$.

1. **Evaluate at $x = \omega_n^k$:**
   $$y_k = P(\omega_n^k) = P_{\text{even}}\!\left((\omega_n^k)^2\right) + \omega_n^k \cdot P_{\text{odd}}\!\left((\omega_n^k)^2\right)$$
   By the **Halving Lemma**, $(\omega_n^k)^2 = \omega_{n/2}^k$, so this simplifies to:
   $$y_k = P_{\text{even}}(\omega_{n/2}^k) + \omega_n^k \cdot P_{\text{odd}}(\omega_{n/2}^k)$$

2. **Evaluate at $x = \omega_n^{k + n/2}$:**
   By the **Negation Property**, $\omega_n^{k + n/2} = -\omega_n^k$. Squaring absorbs the minus sign, so
   $$\left(\omega_n^{k + n/2}\right)^2 = (-\omega_n^k)^2 = (\omega_n^k)^2 = \omega_{n/2}^k$$
   Substituting both into $P(x)$ gives:
   $$y_{k + n/2} = P(\omega_n^{k + n/2}) = P_{\text{even}}(\omega_{n/2}^k) - \omega_n^k \cdot P_{\text{odd}}(\omega_{n/2}^k)$$

Look at the two sets of evaluations needed on the right-hand side as $k$ runs from $0$ to $n/2 - 1$:

- $y_k^{\text{even}} = P_{\text{even}}(\omega_{n/2}^k)$ is literally $\operatorname{DFT}_{n/2}(a_{\text{even}})$.
- $y_k^{\text{odd}} = P_{\text{odd}}(\omega_{n/2}^k)$ is literally $\operatorname{DFT}_{n/2}(a_{\text{odd}})$.

Both subproblems have the **exact same form** as the original problem, just at half the size. Once those two recursive calls return $y^{\text{even}}$ and $y^{\text{odd}}$, we assemble the full vector $y$ in a single linear pass using the **combine equations**:

$$y_k = y_k^{\text{even}} + \omega_n^k \cdot y_k^{\text{odd}}$$

$$y_{k + n/2} = y_k^{\text{even}} - \omega_n^k \cdot y_k^{\text{odd}}$$

for $k = 0, 1, \dots, n/2 - 1$.

The rotating multiplier $\omega_n^k$ is traditionally called a **twiddle factor**. Notice that for each $k$, we compute the product $t = \omega_n^k \cdot y_k^{\text{odd}}$ once, then add it to and subtract it from $y_k^{\text{even}}$ to produce two output entries at once.

#### The Recursive Algorithm

In Rust (assuming a lightweight `Complex` struct supporting `+`, `-`, and `*`), the entire algorithm translates line for line from those equations:

```rust
fn fft(a: &[Complex]) -> Vec<Complex> {
    let n = a.len();
    if n == 1 {
        return vec![a[0]];
    }

    // 1. Split into even-indexed and odd-indexed coefficients
    let mut a_even = Vec::with_capacity(n / 2);
    let mut a_odd = Vec::with_capacity(n / 2);
    for i in 0..n / 2 {
        a_even.push(a[2 * i]);
        a_odd.push(a[2 * i + 1]);
    }

    // 2. Recursively compute the two half-size DFTs
    let y_even = fft(&a_even);
    let y_odd = fft(&a_odd);

    // 3. Combine using the n-th roots of unity
    let mut y = vec![Complex::ZERO; n];
    let angle = 2.0 * std::f64::consts::PI / (n as f64);
    let w_n = Complex::new(angle.cos(), angle.sin());
    let mut w = Complex::ONE; // tracks w_n^k

    for k in 0..n / 2 {
        let t = w * y_odd[k];
        y[k] = y_even[k] + t;
        y[k + n / 2] = y_even[k] - t;
        w = w * w_n;
    }

    y
}
```

Every single line is directly justified by the algebra above—no magic constants, no hidden tricks.

#### Runtime Analysis

Let $T(n)$ be the runtime of `fft` on an input of power-of-two length $n$:

- **Base case:** $T(1) = O(1)$.
- **Split step:** Partitioning $n$ elements into `a_even` and `a_odd` takes $O(n)$ time.
- **Recursive calls:** Two independent calls of size $n/2$ cost $2T(n/2)$.
- **Combine step:** The loop runs $n/2$ times doing $O(1)$ arithmetic per iteration, taking $O(n)$ time.

This gives the classic divide-and-conquer recurrence:

$$T(n) = 2T(n/2) + O(n)$$

To see the solution directly, look at the recursion tree. Because $n$ halves at each step, the tree has depth $\log_2 n$. At depth $d \in \{0, 1, \dots, \log_2 n\}$, there are $2^d$ subproblems, each of size $n / 2^d$. The total split-and-combine work done across level $d$ is

$$2^d \cdot O\!\left(\frac{n}{2^d}\right) = O(n)$$

Summing $O(n)$ work across all $\log_2 n + 1$ levels yields

$$T(n) = O(n \log n)$$

That matches mergesort's exact recurrence, and it shatters the $O(n^2)$ evaluation barrier.

#### Why We Zero-Pad to a Power of Two

Suppose we want to multiply two polynomials $A(x)$ and $B(x)$ with degrees $\deg(A)$ and $\deg(B)$. Before calling `fft`, we must choose the transform length $n$. Two strict constraints dictate that choice:

1. **Enough points to uniquely determine the product:** The product $C(x) = A(x)B(x)$ has degree $\deg(A) + \deg(B)$, which means it has $\deg(A) + \deg(B) + 1$ coefficients. To determine $C(x)$ uniquely from its point-value form, we must evaluate $A$ and $B$ at **at least $\deg(A) + \deg(B) + 1$ distinct points**—that is, $n > \deg(A) + \deg(B)$.

   What goes wrong if $n$ is too small? Because every $n$-th root of unity satisfies $x^n = 1$, any term $c_m x^m$ with $m \ge n$ satisfies $c_m (\omega_n^k)^m = c_m (\omega_n^k)^{m \bmod n}$. High-degree coefficients silently wrap around and add onto lower-degree coefficients, giving you the **cyclic convolution** modulo $x^n - 1$ instead of the true polynomial product.

2. **Clean halving all the way down:** Cooley-Tukey divides $n$ by $2$ at every level until $n = 1$, which requires $n$ to be a power of two.

Combining both requirements, we set $n$ to the **smallest power of two strictly greater than $\deg(A) + \deg(B)$** (equivalently, the smallest $2^m \ge \deg(A) + \deg(B) + 1$). We then **zero-pad** both coefficient arrays with trailing zeros up to length $n$. Trailing zeros do not alter $A(x)$ or $B(x)$ mathematically—they simply add $0 \cdot x^j$ terms—while guaranteeing enough evaluation points and an exact power-of-two recursion.

For example, if $\deg(A) = 2$ and $\deg(B) = 3$, then $\deg(A) + \deg(B) = 5$, so the product has $6$ coefficients. The smallest power of two strictly greater than $5$ is $n = 8$. Notice that $n$ is always strictly less than $2(\deg(A) + \deg(B) + 1)$, so padding at most doubles the input size and never changes the $O(n \log n)$ complexity.

#### Hand-Tracing the Recursion for $n = 4$

Let us run the algorithm by hand on the polynomial

$$P(x) = 1 + 2x + 3x^2 + 4x^3$$

with $a = [1, 2, 3, 4]$, $n = 4$, and $\omega_4 = e^{2\pi i / 4} = i$.

**Top level ($n = 4$, $\omega_4 = i$):**

Split $a = [1, 2, 3, 4]$ by index parity:

- $a_{\text{even}} = [1, 3]$ (representing $P_{\text{even}}(z) = 1 + 3z$)
- $a_{\text{odd}} = [2, 4]$ (representing $P_{\text{odd}}(z) = 2 + 4z$)

Now solve both size-$2$ subproblems.

---

**Level 1, left call: $\operatorname{FFT}([1, 3])$ with $n = 2$, $\omega_2 = e^{2\pi i / 2} = -1$**

- **Split:** $a_{\text{even}} = [1]$ and $a_{\text{odd}} = [3]$.
- **Level 2 base cases ($n = 1$):** $\operatorname{FFT}([1]) = [1]$ and $\operatorname{FFT}([3]) = [3]$.
- **Combine ($k = 0$ only, since $n/2 = 1$):** Here $\omega_2^0 = 1$, so $t = \omega_2^0 \cdot 3 = 3$:
  - $y_0 = 1 + 3 = 4$
  - $y_1 = 1 - 3 = -2$
- **Returns:** $y^{\text{even}} = [4, -2]$.

*(Sanity check: $P_{\text{even}}(1) = 1 + 3 = 4$ and $P_{\text{even}}(-1) = 1 - 3 = -2$.)*

---

**Level 1, right call: $\operatorname{FFT}([2, 4])$ with $n = 2$, $\omega_2 = -1$**

- **Split:** $a_{\text{even}} = [2]$ and $a_{\text{odd}} = [4]$.
- **Level 2 base cases ($n = 1$):** $\operatorname{FFT}([2]) = [2]$ and $\operatorname{FFT}([4]) = [4]$.
- **Combine ($k = 0$):** With $\omega_2^0 = 1$, we get $t = 1 \cdot 4 = 4$:
  - $y_0 = 2 + 4 = 6$
  - $y_1 = 2 - 4 = -2$
- **Returns:** $y^{\text{odd}} = [6, -2]$.

*(Sanity check: $P_{\text{odd}}(1) = 2 + 4 = 6$ and $P_{\text{odd}}(-1) = 2 - 4 = -2$.)*

---

**Top-level combine ($n = 4$, $\omega_4 = i$):**

We now hold $y^{\text{even}} = [4, -2]$ and $y^{\text{odd}} = [6, -2]$. Run the combine loop for $k = 0, 1$:

- **$k = 0$:** $\omega_4^0 = 1$, so $t = 1 \cdot y_0^{\text{odd}} = 1 \cdot 6 = 6$.
  $$y_0 = y_0^{\text{even}} + t = 4 + 6 = 10$$
  $$y_2 = y_0^{\text{even}} - t = 4 - 6 = -2$$

- **$k = 1$:** $\omega_4^1 = i$, so $t = i \cdot y_1^{\text{odd}} = i \cdot (-2) = -2i$.
  $$y_1 = y_1^{\text{even}} + t = -2 + (-2i) = -2 - 2i$$
  $$y_3 = y_1^{\text{even}} - t = -2 - (-2i) = -2 + 2i$$

Putting $(y_0, y_1, y_2, y_3)$ in order gives the final DFT vector:

$$\operatorname{DFT}_4(1, 2, 3, 4) = (10,\; -2 - 2i,\; -2,\; -2 + 2i)$$

Let us verify every entry by plugging $\{1, i, -1, -i\}$ directly into $P(x) = 1 + 2x + 3x^2 + 4x^3$:

- $P(1) = 1 + 2 + 3 + 4 = 10$
- $P(i) = 1 + 2i + 3(-1) + 4(-i) = -2 - 2i$
- $P(-1) = 1 - 2 + 3 - 4 = -2$
- $P(-i) = 1 - 2i + 3(-1) + 4(i) = -2 + 2i$

Every entry matches exactly.

We now have a fast forward pass: we can transform $A$ and $B$ into point-value form in $O(n \log n)$ time and multiply them pointwise in $O(n)$ time. All that stands between us and $O(n \log n)$ polynomial multiplication is the reverse trip—recovering the coefficients of $C(x)$ from its values at the $n$-th roots of unity without falling back to $O(n^2)$ interpolation.

<!-- PAGE 6 -->

## Inversion Without Magic: The Inverse FFT

### The DFT as a Vandermonde Matrix

To invert the Discrete Fourier Transform without guesswork, we need a change of perspective. Stop thinking of polynomial evaluation as a loop or a recursion tree for a moment, and view it as **linear algebra**.

#### Polynomial Evaluation Is a Linear Map

Fix any $n$ evaluation points $x_0, x_1, \dots, x_{n-1}$. Given a coefficient vector $a = (a_0, a_1, \dots, a_{n-1})^T$, the value of $P(x) = \sum_{k=0}^{n-1} a_k x^k$ at the point $x_j$ is

$$y_j = P(x_j) = a_0 + a_1 x_j + a_2 x_j^2 + \dots + a_{n-1} x_j^{n-1} = \sum_{k=0}^{n-1} x_j^k \, a_k$$

Look closely at that equation. Once the points $x_j$ are fixed, each output $y_j$ is simply a **linear combination** of the coefficients $a_0, a_1, \dots, a_{n-1}$. Writing all $n$ equations together gives a single matrix–vector product:

$$\begin{pmatrix} y_0 \\ y_1 \\ y_2 \\ \vdots \\ y_{n-1} \end{pmatrix} = \begin{pmatrix} 1 & x_0 & x_0^2 & \cdots & x_0^{n-1} \\ 1 & x_1 & x_1^2 & \cdots & x_1^{n-1} \\ 1 & x_2 & x_2^2 & \cdots & x_2^{n-1} \\ \vdots & \vdots & \vdots & \ddots & \vdots \\ 1 & x_{n-1} & x_{n-1}^2 & \cdots & x_{n-1}^{n-1} \end{pmatrix} \begin{pmatrix} a_0 \\ a_1 \\ a_2 \\ \vdots \\ a_{n-1} \end{pmatrix}$$

A matrix with this structure—where row $j$ holds the consecutive powers $1, x_j, x_j^2, \dots, x_j^{n-1}$—is called a **Vandermonde matrix**.

Now specialize the points to the $n$-th roots of unity: set $x_j = \omega_n^j$ for $j = 0, 1, \dots, n - 1$. Using zero-based indexing for rows $j$ and columns $k$, entry $(j, k)$ of the resulting matrix $V_n$ is

$$(V_n)_{j, k} = (\omega_n^j)^k = \omega_n^{jk}, \qquad 0 \le j, k \le n - 1$$

Written out in full, the **DFT matrix** $V_n$ is:

$$V_n = \begin{pmatrix} 1 & 1 & 1 & \cdots & 1 \\ 1 & \omega_n & \omega_n^2 & \cdots & \omega_n^{n-1} \\ 1 & \omega_n^2 & \omega_n^4 & \cdots & \omega_n^{2(n-1)} \\ \vdots & \vdots & \vdots & \ddots & \vdots \\ 1 & \omega_n^{n-1} & \omega_n^{2(n-1)} & \cdots & \omega_n^{(n-1)(n-1)} \end{pmatrix}$$

With this notation, the entire Discrete Fourier Transform collapses into one clean equation:

$$y = V_n a$$

Notice what the Cooley-Tukey algorithm from the previous section actually accomplished. Multiplying a dense $n \times n$ matrix by a vector naively takes $O(n^2)$ time. FFT computes the exact same product $V_n a$ in $O(n \log n)$ time by exploiting the algebraic structure built into the entries $\omega_n^{jk}$.

#### Why Interpolation Reduces to Matrix Inversion

Writing evaluation as $y = V_n a$ immediately strips away the mystery from interpolation.

Because the $n$ evaluation points $1, \omega_n, \omega_n^2, \dots, \omega_n^{n-1}$ are all distinct, every value vector $y \in \mathbb{C}^n$ corresponds to a **unique** polynomial of degree strictly less than $n$, and therefore a unique coefficient vector $a \in \mathbb{C}^n$. In linear algebra terms, the linear map $a \mapsto V_n a$ is a bijection, so $V_n$ is invertible. (Equivalently, a Vandermonde matrix has determinant $\det(V) = \prod_{0 \le r < s < n} (x_s - x_r)$, which is nonzero whenever all $x_j$ are distinct.)

Multiplying both sides of $y = V_n a$ on the left by $V_n^{-1}$ yields the exact formula for interpolation:

$$a = V_n^{-1} y$$

That is all the **Inverse Discrete Fourier Transform (IDFT)** is. Forward evaluation multiplies by $V_n$; backward interpolation multiplies by $V_n^{-1}$.

At first glance, this might look like we have only traded one hard problem for another. For a generic $n \times n$ matrix, computing $V^{-1}$ via Gaussian elimination takes $O(n^3)$ time, and even with $V^{-1}$ precomputed, multiplying it by $y$ still costs $O(n^2)$. To invert in $O(n \log n)$ time, we need $V_n^{-1}$ to have a clean closed form—ideally one with the same structure as $V_n$ itself so our fast algorithm applies directly.

Before deriving $V_n^{-1}$, let us make $V_n$ concrete on $n = 4$.

#### Explicit Example: Building and Applying $V_4$

Set $n = 4$, where the primitive $4$-th root of unity is $\omega_4 = e^{2\pi i / 4} = i$. Its powers repeat in a cycle of length $4$:

$$i^0 = 1, \qquad i^1 = i, \qquad i^2 = -1, \qquad i^3 = -i$$

Build $V_4$ by placing $(V_4)_{j, k} = \omega_4^{jk} = i^{jk}$ at each row $j$ and column $k$ for $j, k \in \{0, 1, 2, 3\}$:

$$V_4 = \begin{pmatrix} i^{0\cdot 0} & i^{0\cdot 1} & i^{0\cdot 2} & i^{0\cdot 3} \\ i^{1\cdot 0} & i^{1\cdot 1} & i^{1\cdot 2} & i^{1\cdot 3} \\ i^{2\cdot 0} & i^{2\cdot 1} & i^{2\cdot 2} & i^{2\cdot 3} \\ i^{3\cdot 0} & i^{3\cdot 1} & i^{3\cdot 2} & i^{3\cdot 3} \end{pmatrix} = \begin{pmatrix} i^0 & i^0 & i^0 & i^0 \\ i^0 & i^1 & i^2 & i^3 \\ i^0 & i^2 & i^4 & i^6 \\ i^0 & i^3 & i^6 & i^9 \end{pmatrix}$$

Reduce every exponent modulo $4$ (since $i^4 = 1$):

- **Row $0$:** $(i^0, i^0, i^0, i^0) = (1,\; 1,\; 1,\; 1)$
- **Row $1$:** $(i^0, i^1, i^2, i^3) = (1,\; i,\; -1,\; -i)$
- **Row $2$:** $(i^0, i^2, i^0, i^2) = (1,\; -1,\; 1,\; -1)$
- **Row $3$:** $(i^0, i^3, i^2, i^1) = (1,\; -i,\; -1,\; i)$

This gives the explicit $4 \times 4$ DFT matrix:

$$V_4 = \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & i & -1 & -i \\ 1 & -1 & 1 & -1 \\ 1 & -i & -1 & i \end{pmatrix}$$

Two visual symmetries stand out immediately: $V_4$ is symmetric across its main diagonal ($V_4^T = V_4$, since $\omega_n^{jk} = \omega_n^{kj}$), and every single entry sits on the unit circle with magnitude $1$.

Now multiply $V_4$ by $a = (1, 2, 3, 4)^T$, the coefficient vector of $P(x) = 1 + 2x + 3x^2 + 4x^3$:

$$V_4 a = \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & i & -1 & -i \\ 1 & -1 & 1 & -1 \\ 1 & -i & -1 & i \end{pmatrix} \begin{pmatrix} 1 \\ 2 \\ 3 \\ 4 \end{pmatrix}$$

Compute each row's dot product with $(1, 2, 3, 4)^T$:

- **Row $0$** ($P(1)$):
  $$y_0 = 1(1) + 1(2) + 1(3) + 1(4) = 1 + 2 + 3 + 4 = 10$$

- **Row $1$** ($P(i)$):
  $$y_1 = 1(1) + i(2) + (-1)(3) + (-i)(4) = (1 - 3) + (2 - 4)i = -2 - 2i$$

- **Row $2$** ($P(-1)$):
  $$y_2 = 1(1) + (-1)(2) + 1(3) + (-1)(4) = 1 - 2 + 3 - 4 = -2$$

- **Row $3$** ($P(-i)$):
  $$y_3 = 1(1) + (-i)(2) + (-1)(3) + i(4) = (1 - 3) + (-2 + 4)i = -2 + 2i$$

Stacking the four entries gives:

$$y = V_4 \begin{pmatrix} 1 \\ 2 \\ 3 \\ 4 \end{pmatrix} = \begin{pmatrix} 10 \\ -2 - 2i \\ -2 \\ -2 + 2i \end{pmatrix}$$

Every entry reproduces the exact vector from our recursive FFT hand-trace.

With evaluation framed as $y = V_n a$, the problem of fast interpolation boils down to one clean question: what does $V_n^{-1}$ look like? As we are about to see, the rows of $V_n$ have a remarkable cancellation property that hands us $V_n^{-1}$ almost for free.

<!-- PAGE 7 -->

### Orthogonality and Why Inverse FFT Is the Same Algorithm

For a generic $n \times n$ matrix, inverting it is messy. For the DFT matrix $V_n$, the inverse almost writes itself.

Define $\overline{V_n}$ to be the **entrywise complex conjugate** of $V_n$. Since $\omega_n = e^{2\pi i / n}$ lies on the unit circle, conjugating it reverses its angle and gives its multiplicative inverse:

$$\overline{\omega_n} = e^{-2\pi i / n} = \omega_n^{-1}$$

Applying conjugation to every entry $(V_n)_{j, k} = \omega_n^{jk}$ gives:

$$(\overline{V_n})_{j, k} = \overline{\omega_n^{jk}} = (\overline{\omega_n})^{jk} = \omega_n^{-jk}, \qquad 0 \le j, k \le n - 1$$

Notice that $\overline{V_n}$ is another Vandermonde matrix, built from the reversed root $\omega_n^{-1}$ instead of $\omega_n$. Here is the central result that makes fast interpolation possible:

$$V_n^{-1} = \frac{1}{n} \overline{V_n}$$

In words: to invert the DFT matrix, you simply conjugate every entry and divide by $n$. Let us prove this directly.

#### Proving $V_n \overline{V_n} = n I_n$

To prove $V_n^{-1} = \frac{1}{n} \overline{V_n}$, it suffices to show that $V_n \overline{V_n} = n I_n$, where $I_n$ is the $n \times n$ identity matrix.

Compute entry $(j, k)$ of the matrix product $V_n \overline{V_n}$ for any $0 \le j, k \le n - 1$:

$$(V_n \overline{V_n})_{j, k} = \sum_{m=0}^{n-1} (V_n)_{j, m} \, (\overline{V_n})_{m, k} = \sum_{m=0}^{n-1} \omega_n^{jm} \, \omega_n^{-mk} = \sum_{m=0}^{n-1} \omega_n^{(j - k)m}$$

Let $r = \omega_n^{j - k}$. The sum is the finite geometric series $\sum_{m=0}^{n-1} r^m$. Two cases cover every entry of the matrix.

**Case 1: Diagonal entries ($j = k$).**

Here $j - k = 0$, so $r = \omega_n^0 = 1$. Every term in the sum equals $1$:

$$(V_n \overline{V_n})_{j, j} = \sum_{m=0}^{n-1} 1^m = \underbrace{1 + 1 + \dots + 1}_{n \text{ terms}} = n$$

**Case 2: Off-diagonal entries ($j \neq k$).**

First confirm that $r \neq 1$. Because $0 \le j, k \le n - 1$ and $j \neq k$, the integer $d = j - k$ satisfies $0 < |d| < n$, so $d$ is not a multiple of $n$. Since $\omega_n = e^{2\pi i / n}$ is a primitive $n$-th root of unity, $\omega_n^d = 1$ holds if and only if $n$ divides $d$. Therefore $r = \omega_n^d \neq 1$.

Because $r \neq 1$, we can apply the finite geometric series formula:

$$\sum_{m=0}^{n-1} r^m = \frac{r^n - 1}{r - 1}$$

Now evaluate $r^n$ using $\omega_n^n = 1$:

$$r^n = (\omega_n^{j - k})^n = (\omega_n^n)^{j - k} = 1^{j - k} = 1$$

The numerator vanishes while the denominator $r - 1$ stays nonzero:

$$(V_n \overline{V_n})_{j, k} = \frac{1 - 1}{\omega_n^{j - k} - 1} = 0$$

There is a crisp geometric reason this sum disappears. As $m$ runs from $0$ to $n - 1$, the terms $r^m = e^{2\pi i (j - k) m / n}$ march around the unit circle in equal nonzero angular steps. They land uniformly on the vertices of a regular polygon centered at the origin, so the vectors are perfectly balanced in every direction and cancel out to zero. Equivalently, multiplying the sum $S = \sum_{m=0}^{n-1} r^m$ by $r$ rotates the entire set of vectors onto itself (since $r^n = 1$), giving $rS = S$. The only point in the complex plane unchanged by a nonzero rotation is $0$.

Combining both cases gives:

$$(V_n \overline{V_n})_{j, k} = \begin{cases} n & \text{if } j = k, \\ 0 & \text{if } j \neq k. \end{cases}$$

In matrix form, $V_n \overline{V_n} = n I_n$. Dividing both sides by $n$ completes the proof:

$$V_n \left(\frac{1}{n} \overline{V_n}\right) = I_n \implies V_n^{-1} = \frac{1}{n} \overline{V_n}$$

Why is this section titled **orthogonality**? Recall that $V_n$ is symmetric ($V_n^T = V_n$), so column $k$ of $\overline{V_n}$ is just the complex conjugate of row $k$ of $V_n$. That means entry $(j, k)$ of $V_n \overline{V_n}$ is literally the standard complex inner product $\langle r_j, r_k \rangle = \sum_{m=0}^{n-1} (r_j)_m \overline{(r_k)_m}$ of row $j$ and row $k$. Distinct rows are mutually orthogonal (inner product $0$), and every row has squared norm $n$. Rescaling by $1/\sqrt{n}$ makes $\frac{1}{\sqrt{n}} V_n$ a **unitary matrix**, whose inverse is always its conjugate transpose.

#### Explicit Verification on $V_4$

Let us check this cancellation directly on $n = 4$. Starting from $V_4$ in the previous section, replace every $i$ with $-i$ (leaving $1$ and $-1$ unchanged) to form $\overline{V_4}$:

$$V_4 = \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & i & -1 & -i \\ 1 & -1 & 1 & -1 \\ 1 & -i & -1 & i \end{pmatrix}, \qquad \overline{V_4} = \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & -i & -1 & i \\ 1 & -1 & 1 & -1 \\ 1 & i & -1 & -i \end{pmatrix}$$

Take **row $1$ of $V_4$**, which is $(1, i, -1, -i)$, and dot it against two columns of $\overline{V_4}$:

- **Against column $1$ of $\overline{V_4}$**, $(1, -i, -1, i)^T$ (diagonal case, $j = k = 1$):
  $$(V_4 \overline{V_4})_{1, 1} = 1(1) + i(-i) + (-1)(-1) + (-i)(i) = 1 + 1 + 1 + 1 = 4$$
  Every phase aligns to $+1$, summing to $n = 4$.

- **Against column $2$ of $\overline{V_4}$**, $(1, -1, 1, -1)^T$ (off-diagonal case, $j = 1, k = 2$):
  $$(V_4 \overline{V_4})_{1, 2} = 1(1) + i(-1) + (-1)(1) + (-i)(-1) = 1 - i - 1 + i = 0$$
  Look at the four terms: $1, -i, -1, i$. They are the four cardinal directions on the unit circle, canceling in opposite pairs ($1 - 1 = 0$ and $-i + i = 0$).

#### Recovering the Coefficients $(1, 2, 3, 4)$

Now apply $a = \frac{1}{4} \overline{V_4} y$ to the DFT vector $y = (10, -2 - 2i, -2, -2 + 2i)^T$ that we computed earlier for $P(x) = 1 + 2x + 3x^2 + 4x^3$:

$$a = \frac{1}{4} \begin{pmatrix} 1 & 1 & 1 & 1 \\ 1 & -i & -1 & i \\ 1 & -1 & 1 & -1 \\ 1 & i & -1 & -i \end{pmatrix} \begin{pmatrix} 10 \\ -2 - 2i \\ -2 \\ -2 + 2i \end{pmatrix}$$

Compute each row of $\overline{V_4} y$ step by step:

- **Row $0$:**
  $$1(10) + 1(-2 - 2i) + 1(-2) + 1(-2 + 2i) = (10 - 2 - 2 - 2) + (-2 + 2)i = 4$$

- **Row $1$:**
  $$1(10) + (-i)(-2 - 2i) + (-1)(-2) + i(-2 + 2i)$$
  Expand the complex products using $i^2 = -1$: $(-i)(-2 - 2i) = 2i + 2i^2 = -2 + 2i$, and $i(-2 + 2i) = -2i + 2i^2 = -2 - 2i$. Adding all four terms gives:
  $$10 + (-2 + 2i) + 2 + (-2 - 2i) = (10 - 2 + 2 - 2) + (2 - 2)i = 8$$

- **Row $2$:**
  $$1(10) + (-1)(-2 - 2i) + 1(-2) + (-1)(-2 + 2i) = 10 + (2 + 2i) - 2 + (2 - 2i) = 12$$

- **Row $3$:**
  $$1(10) + i(-2 - 2i) + (-1)(-2) + (-i)(-2 + 2i)$$
  Here $i(-2 - 2i) = -2i - 2i^2 = 2 - 2i$, and $(-i)(-2 + 2i) = 2i - 2i^2 = 2 + 2i$. Adding all four terms gives:
  $$10 + (2 - 2i) + 2 + (2 + 2i) = (10 + 2 + 2 + 2) + (-2 + 2)i = 16$$

Every imaginary part cancels cleanly, leaving:

$$a = \frac{1}{4} \begin{pmatrix} 4 \\ 8 \\ 12 \\ 16 \end{pmatrix} = \begin{pmatrix} 1 \\ 2 \\ 3 \\ 4 \end{pmatrix}$$

We recover the exact coefficient vector of $P(x) = 1 + 2x + 3x^2 + 4x^3$.

#### Why Inverse FFT Runs the Exact Same Code

Look at what $a = \frac{1}{n} \overline{V_n} y$ actually computes for each index $j$:

$$a_j = \frac{1}{n} \sum_{k=0}^{n-1} y_k \, (\omega_n^{-1})^{jk}$$

Ignore the $\frac{1}{n}$ factor for a second. The sum $\sum_{k=0}^{n-1} y_k (\omega_n^{-1})^{jk}$ is simply **evaluating the polynomial $Y(x) = \sum_{k=0}^{n-1} y_k x^k$ at the points $1, \omega_n^{-1}, \omega_n^{-2}, \dots, \omega_n^{-(n-1)}$**.

Does our $O(n \log n)$ Cooley-Tukey algorithm still work if we replace $\omega_n$ by $\omega_n^{-1}$? Check the only two algebraic properties the recursion used:

1. **Negation Property:** Because $\omega_n^{n/2} = -1$, we also have $\omega_n^{-n/2} = (-1)^{-1} = -1$, so:
   $$(\omega_n^{-1})^{k + n/2} = -(\omega_n^{-1})^k$$
2. **Halving Lemma:** Squaring the reversed $n$-th roots produces the reversed $(n/2)$-th roots, each twice:
   $$\bigl((\omega_n^{-1})^k\bigr)^2 = (\omega_n^{-2})^k = (\omega_{n/2}^{-1})^k$$

Geometrically, $\omega_n$ steps counterclockwise around the unit circle by $2\pi / n$, while $\omega_n^{-1}$ steps **clockwise** by the exact same angle. The recursion tree, the even/odd split, the combine formulas, and the $O(n \log n)$ complexity are completely unchanged.

That is why every FFT library uses a single function—often taking one boolean flag `invert`:

- **Forward FFT (`invert = false`):** run Cooley-Tukey with base rotation $\omega_n = e^{+2\pi i / n}$.
- **Inverse FFT (`invert = true`):** run the exact same Cooley-Tukey routine with base rotation $\omega_n^{-1} = e^{-2\pi i / n}$, then divide every output entry by $n$.

With that, the entire $O(n \log n)$ polynomial multiplication pipeline is complete in theory: pad both polynomials to a power of two $n > \deg(A) + \deg(B)$, transform both with forward FFT, multiply pointwise in $O(n)$, and transform back with inverse FFT.

In practice, however, recursive FFT allocates temporary arrays at every level of the tree and pays heavy function-call and cache penalties. Next, we unroll the recursion completely to build the fast, in-place iterative FFT used in real implementations.

<!-- PAGE 8 -->

## From Recursion to Metal: Iterative FFT

### Unrolling Recursion into Bit-Reversal Permutation

Our recursive Cooley-Tukey algorithm already achieves the optimal $O(n \log n)$ operation count, yet in practice it leaves serious performance on the table. Every recursive call allocates two fresh arrays (`a_even` and `a_odd`), copies elements into them, recurses, and then discards them. Across all $O(n)$ nodes of the recursion tree, those heap allocations, pointer chases, and stack frames dominate runtime.

Notice something striking about the top-down half of the recursion: **it does zero arithmetic.** On the way down, Cooley-Tukey never adds or multiplies a single number. It only shuffles elements until each leaf holds a single coefficient. All the actual math happens on the way back up.

That suggests a clean systems optimization. If we can figure out the exact order in which the elements sit at the leaves of the recursion tree, we can rearrange the input array into that leaf order up front, in place, and skip the entire downward phase.

#### Tracing the Splits for $n = 8$

To see what the leaf order looks like, track the original indices of an $n = 8$ array through every level of even/odd partitioning. At each level, every subarray is split into its **local** even positions ($0, 2, \dots$) on the left and its **local** odd positions ($1, 3, \dots$) on the right:

- **Level 0 (input, length 8):**
  `[0, 1, 2, 3, 4, 5, 6, 7]`
- **Level 1 (2 subarrays of length 4):**
  `[0, 2, 4, 6]` | `[1, 3, 5, 7]`
- **Level 2 (4 subarrays of length 2):**
  `[0, 4]` | `[2, 6]` | `[1, 5]` | `[3, 7]`
- **Level 3 (8 leaves of length 1):**
  `[0]` | `[4]` | `[2]` | `[6]` | `[1]` | `[5]` | `[3]` | `[7]`

Read the leaves from left to right: `[0, 4, 2, 6, 1, 5, 3, 7]`. That order is not random at all.

#### Why Partitioning by Parity Reverses the Bits

Let $n = 2^L$ so that every index $i \in \{0, 1, \dots, n - 1\}$ is an $L$-bit binary number:

$$i = (b_{L-1} b_{L-2} \dots b_1 b_0)_2$$

Here $b_0$ is the least significant bit (LSB) and $b_{L-1}$ is the most significant bit (MSB). Follow what happens to index $i$ as it descends the recursion tree:

1. **Level 1:** We send even indices to the left half and odd indices to the right half. Parity is just the least significant bit $b_0$. If $b_0 = 0$, the element goes to the left half (final leaf positions whose MSB is $0$). If $b_0 = 1$, it goes to the right half (final leaf positions whose MSB is $1$). So **$b_0$ becomes bit $L - 1$ of the final position**.
2. **Re-indexing inside the half:** Inside either half of length $n/2$, element $i$ now sits at local index $\lfloor i / 2 \rfloor = i \gg 1$. Shifting right drops $b_0$, giving the $(L - 1)$-bit local index $(b_{L-1} \dots b_2 b_1)_2$.
3. **Level 2:** We split each half by the parity of its local index. The least significant bit of $(b_{L-1} \dots b_2 b_1)_2$ is $b_1$. So $b_1 = 0$ goes to the left quarter within that half, and $b_1 = 1$ goes to the right quarter. Thus **$b_1$ becomes bit $L - 2$ of the final position**.
4. **Level $d$ (for $1 \le d \le L$):** After $d - 1$ right shifts, the local index's parity bit is $b_{d-1}$. It picks the left or right branch at depth $d$, fixing bit $L - d$ of the final position.

After all $L$ splits, the element originally at index $i$ lands at leaf position $\operatorname{rev}(i)$ obtained by reading the $L$ bits of $i$ backwards:

$$i = (b_{L-1} b_{L-2} \dots b_1 b_0)_2 \quad \longmapsto \quad \operatorname{rev}(i) = (b_0 b_1 \dots b_{L-2} b_{L-1})_2$$

There is a simple intuition behind this. Standard sorted order compares integers from their **most** significant bit down to their least significant bit. Repeated even/odd partitioning sorts them in the exact opposite order—from their **least** significant bit up to their most significant bit—which is equivalent to sorting by the bit-reversed key.

#### Fixed Points and In-Place Swaps

Check every index in our $n = 8$ ($L = 3$) trace against its 3-bit reversal:

| Original index $i$ | Binary ($3$ bits) | Reversed binary | Leaf index $\operatorname{rev}(i)$ | Action |
| :---: | :---: | :---: | :---: | :--- |
| $0$ | `000` | `000` | $0$ | Fixed point |
| $1$ | `001` | `100` | $4$ | Swap $1 \leftrightarrow 4$ |
| $2$ | `010` | `010` | $2$ | Fixed point |
| $3$ | `011` | `110` | $6$ | Swap $3 \leftrightarrow 6$ |
| $4$ | `100` | `001` | $1$ | (Already swapped with $1$) |
| $5$ | `101` | `101` | $5$ | Fixed point |
| $6$ | `110` | `011` | $3$ | (Already swapped with $3$) |
| $7$ | `111` | `111` | $7$ | Fixed point |

Look at the symmetry: reversing a bit-string twice always gives the original bit-string back:

$$\operatorname{rev}(\operatorname{rev}(i)) = i$$

In permutation terms, bit-reversal is an **involution**: it decomposes completely into fixed points (palindromic bit patterns like `000`, `010`, `101`, `111`) and disjoint swaps (such as $1\ (001_2) \leftrightarrow 4\ (100_2)$ and $3\ (011_2) \leftrightarrow 6\ (110_2)$). Because there are no cycles of length $3$ or more, we can permute the array **in place** using plain pairwise swaps.

One classic bug to watch out for: only swap when `i < rev[i]`. If you swap unconditionally for every `i`, you will swap `1` with `4` at `i = 1` and then swap them right back at `i = 4`, leaving the array unchanged.

#### Computing All Bit-Reversals in $O(n)$ Time

Reversing each index bit by bit in a loop takes $O(\log n)$ per element, or $O(n \log n)$ overall. That does not hurt the asymptotic complexity of FFT, but we can compute the entire table `rev[0..n]` in clean $O(n)$ time with a single dynamic-programming recurrence.

For any $i \ge 1$, write its $L$ bits as $(b_{L-1} b_{L-2} \dots b_1 b_0)_2$, and look at `i >> 1`:

$$i \gg 1 = (0\, b_{L-1} b_{L-2} \dots b_1)_2$$

Since $i \gg 1 < i$, we have already computed `rev[i >> 1]`, which reverses those $L$ bits:

$$\operatorname{rev}[i \gg 1] = (b_1 b_2 \dots b_{L-1}\, 0)_2$$

Right-shift that value by $1$. The trailing `0` falls off, the bits $b_1, \dots, b_{L-1}$ slide into their exact target positions, and a fresh `0` opens up at the MSB (bit $L - 1$):

$$\operatorname{rev}[i \gg 1] \gg 1 = (0\, b_1 b_2 \dots b_{L-1})_2$$

All that is missing is $b_0$ in bit position $L - 1$. Extract $b_0 = i \mathbin{\&} 1$, shift it left by $L - 1$, and combine the two disjoint parts with bitwise OR:

$$\operatorname{rev}[i] = (\operatorname{rev}[i \gg 1] \gg 1) \mid ((i \mathbin{\&} 1) \ll (L - 1))$$

Let us trace this recurrence by hand for $n = 8$ ($L = 3$, so $L - 1 = 2$), starting from `rev[0] = 0` (`000`):

- $i = 1\ (001_2)$: `rev[0] >> 1` is `000`, `(1 & 1) << 2` is `100` $\implies$ `rev[1] = 100` $= 4$.
- $i = 2\ (010_2)$: `rev[1] >> 1` is `010`, `(2 & 1) << 2` is `000` $\implies$ `rev[2] = 010` $= 2$.
- $i = 3\ (011_2)$: `rev[1] >> 1` is `010`, `(3 & 1) << 2` is `100` $\implies$ `rev[3] = 110` $= 6$.
- $i = 4\ (100_2)$: `rev[2] >> 1` is `001`, `(4 & 1) << 2` is `000` $\implies$ `rev[4] = 001` $= 1$.
- $i = 5\ (101_2)$: `rev[2] >> 1` is `001`, `(5 & 1) << 2` is `100` $\implies$ `rev[5] = 101` $= 5$.
- $i = 6\ (110_2)$: `rev[3] >> 1` is `011`, `(6 & 1) << 2` is `000` $\implies$ `rev[6] = 011` $= 3$.
- $i = 7\ (111_2)$: `rev[3] >> 1` is `011`, `(7 & 1) << 2` is `100` $\implies$ `rev[7] = 111` $= 7$.

That reproduces `[0, 4, 2, 6, 1, 5, 3, 7]` in $O(1)$ bitwise operations per index. Here is the complete in-place permutation in Rust:

```rust
fn bit_reverse_permute<T>(a: &mut [T]) {
    let n = a.len();
    debug_assert!(n.is_power_of_two());
    if n <= 1 {
        return;
    }

    let log_n = n.trailing_zeros() as usize;
    let mut rev = vec![0usize; n];
    for i in 1..n {
        rev[i] = (rev[i >> 1] >> 1) | ((i & 1) << (log_n - 1));
        if i < rev[i] {
            a.swap(i, rev[i]);
        }
    }
}
```

Note that in Rust, you can even avoid the `rev` buffer completely by computing `let j = i.reverse_bits() >> (usize::BITS - log_n as u32);` on the fly (which compiles to a single `rbit` instruction on ARM64), whereas the recurrence above is the standard portable $O(n)$ pattern across languages.

Checking our running $n = 4$ polynomial $P(x) = 1 + 2x + 3x^2 + 4x^3$ with coefficients `[1, 2, 3, 4]`: for $L = 2$, the only non-trivial swap is $1\ (01_2) \leftrightarrow 2\ (10_2)$, which turns `[1, 2, 3, 4]` into `[1, 3, 2, 4]`. With the leaves now sitting side by side in a single flat array, every pair of subproblems that the recursion tree used to merge is already adjacent in memory—setting us up to run the entire FFT bottom-up and in place.

<!-- PAGE 9 -->

### In-Place Butterflies and Floating-Point Precision Limits

Once the input array is bit-reversed, every leaf sits in its final slot. A length-1 slice is already its own size-1 DFT (since $\omega_1^0 = 1$). Now we just walk up the recursion tree, merging adjacent halves into blocks of length $\text{len} = 2, 4, 8, \dots, n$.

#### The In-Place Butterfly

At stage $\text{len}$ (with $\text{half} = \text{len} / 2$), the array consists of $n / \text{len}$ independent blocks. Inside the block starting at `start`, the two halves hold the completed DFTs from the previous stage:

- `a[start .. start + half]` holds the even subproblem's DFT ($y^{\text{even}}$).
- `a[start + half .. start + len]` holds the odd subproblem's DFT ($y^{\text{odd}}$).

For each offset $k \in \{0, 1, \dots, \text{half} - 1\}$, let $u = a[\text{start} + k]$ and $v = a[\text{start} + k + \text{half}]$. Using the twiddle factor $w = \omega_{\text{len}}^k$, the Cooley-Tukey combine step writes:

$$t = w \cdot v$$
$$a[\text{start} + k] \leftarrow u + t$$
$$a[\text{start} + k + \text{half}] \leftarrow u - t$$

Notice the data dependency: indices `start + k` and `start + k + half` read only from each other and are never touched again during this stage. That means we can overwrite both slots **in place** using a single temporary complex value `t`, with zero extra array allocations.

If you draw the data flow between the two inputs and two outputs, the crossed lines look like wings—which is why this operation is called a **butterfly**:

```text
a[start + k]        = u ─────────┬────(+)──▶ u + w * v
                                  \  /
                                   \/
                                   /\
                                  /  \
a[start + k + half] = v ──(×w)───┴────(-)──▶ u - w * v
```

The memory access pattern is also hardware-friendly. During the early stages, `len` is small, so each block fits inside a single cache line in L1. During the larger stages, the inner loop sweeps linearly across two contiguous slices (`a[start + k]` and `a[start + k + half]`), which the CPU prefetcher streams effortlessly.

#### Hand-Trace on `[1, 3, 2, 4]`

Let us run both bottom-up stages in place on the bit-reversed coefficients of $P(x) = 1 + 2x + 3x^2 + 4x^3$, starting from `a = [1, 3, 2, 4]`:

**Stage 1: `len = 2`, `half = 1`**
The principal root is $\omega_2 = e^{2\pi i / 2} = -1$. The only offset is $k = 0$, giving $w = \omega_2^0 = 1$.

- **Block `start = 0`** (indices `0` and `1`): $u = 1$, $v = 3$, $t = 1 \cdot 3 = 3$.
  - `a[0] = 1 + 3 = 4`
  - `a[1] = 1 - 3 = -2`
- **Block `start = 2`** (indices `2` and `3`): $u = 2$, $v = 4$, $t = 1 \cdot 4 = 4$.
  - `a[2] = 2 + 4 = 6`
  - `a[3] = 2 - 4 = -2`

After Stage 1, `a = [4, -2, 6, -2]`. Look at those two halves: `[4, -2]` is the DFT of $P_{\text{even}}(y) = 1 + 3y$, and `[6, -2]` is the DFT of $P_{\text{odd}}(y) = 2 + 4y$—the exact intermediate values our recursive tree produced.

**Stage 2: `len = 4`, `half = 2`**
The principal root is $\omega_4 = e^{2\pi i / 4} = i$. There is one block (`start = 0`) and two offsets:

- **$k = 0$** ($w = \omega_4^0 = 1$, indices `0` and `2`): $u = 4$, $v = 6$, $t = 1 \cdot 6 = 6$.
  - `a[0] = 4 + 6 = 10`
  - `a[2] = 4 - 6 = -2`
- **$k = 1$** ($w = \omega_4^1 = i$, indices `1` and `3`): $u = -2$, $v = -2$, $t = i \cdot (-2) = -2i$.
  - `a[1] = -2 + (-2i) = -2 - 2i`
  - `a[3] = -2 - (-2i) = -2 + 2i`

After Stage 2, `a = [10, -2 - 2i, -2, -2 + 2i]`. We reproduced the exact DFT vector from our recursive and matrix derivations without allocating a single subarray.

#### The Three-Loop Structure and Twiddle-Factor Drift

The iterative engine is just three nested loops:

1. **Outer loop (`len`)**: doubles from $2$ to $n$, running $\log_2 n$ stages.
2. **Middle loop (`start`)**: steps by `len` from $0$ to $n - 1$, visiting all $n / \text{len}$ blocks.
3. **Inner loop (`k`)**: runs from $0$ to `half - 1`, executing `half` butterflies per block.

Each stage executes $(n / \text{len}) \cdot (\text{len} / 2) = n / 2$ butterflies, giving exactly $\frac{n}{2} \log_2 n$ butterflies in total.

There is one subtle numerical trap inside the inner loop: **how you generate the twiddle factors $\omega_{\text{len}}^k$.** Many short templates initialize `w = 1` and update `w = w * w_len` on every step of `k`. That is convenient, but dangerous. Every floating-point multiplication introduces a small rounding error (around $10^{-16}$ in `f64`). When `len` $= 2^{20}$, you chain over half a million multiplications in a row. Both the radius $|w|$ and the phase angle drift steadily away from the unit circle, throwing away roughly $18$ bits of accuracy before the butterfly even starts.

Calling `cos` and `sin` inside the inner loop avoids drift, since each root is evaluated directly from $2\pi k / \text{len}$, but paying for $O(n \log n)$ trig calls is slow.

The clean fix gets both speed and full precision: **precompute a single table `roots` of length $n$ once before the loops.**

- Fill the top half `roots[n/2 + k]` for $k = 0, \dots, n/2 - 1$ directly with `cos` and `sin` at angle $\pm 2\pi k / n$. That is only $n/2$ trig calls total, with zero cumulative error.
- Fill the lower halves bottom-up by setting `roots[i] = roots[2 * i]` for $i = n/2 - 1$ down to $1$. Why does this work? Because for any stage `half`, $\omega_{2\cdot\text{half}}^k = \omega_{4\cdot\text{half}}^{2k}$, so slot `half + k` simply copies slot `2 * (half + k)` from the next larger stage—zero trig calls and zero multiplications.

Inside the stage loop, `roots[half + k]` gives the exact `f64` twiddle factor via a contiguous, unit-stride array lookup:

```rust
#[derive(Clone, Copy, Debug)]
struct Complex {
    re: f64,
    im: f64,
}

impl Complex {
    fn new(re: f64, im: f64) -> Self {
        Self { re, im }
    }
    fn add(self, o: Self) -> Self {
        Self::new(self.re + o.re, self.im + o.im)
    }
    fn sub(self, o: Self) -> Self {
        Self::new(self.re - o.re, self.im - o.im)
    }
    fn mul(self, o: Self) -> Self {
        Self::new(
            self.re * o.re - self.im * o.im,
            self.re * o.im + self.im * o.re,
        )
    }
}

fn fft(a: &mut [Complex], invert: bool) {
    let n = a.len();
    debug_assert!(n.is_power_of_two());
    if n <= 1 {
        return;
    }

    bit_reverse_permute(a);

    // Precompute exact twiddle factors with zero cumulative drift.
    let sign = if invert { -1.0 } else { 1.0 };
    let half_n = n / 2;
    let mut roots = vec![Complex::new(0.0, 0.0); n];
    for k in 0..half_n {
        let angle = sign * 2.0 * std::f64::consts::PI * (k as f64) / (n as f64);
        roots[half_n + k] = Complex::new(angle.cos(), angle.sin());
    }
    for i in (1..half_n).rev() {
        roots[i] = roots[2 * i];
    }

    // Three-loop bottom-up butterfly passes.
    let mut len = 2;
    while len <= n {
        let half = len / 2;
        for start in (0..n).step_by(len) {
            for k in 0..half {
                let u = a[start + k];
                let t = roots[half + k].mul(a[start + k + half]);
                a[start + k] = u.add(t);
                a[start + k + half] = u.sub(t);
            }
        }
        len *= 2;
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

(In performance-critical Rust, replacing the middle loop with `a.chunks_exact_mut(len)` and `block.split_at_mut(half)` also lets the compiler eliminate bounds checks inside the butterfly loop.)

#### Floating-Point Precision Limits

Even with drift-free twiddle factors, complex FFT on integer polynomials eventually hits a hard wall: the **53-bit significand of IEEE 754 `f64`**.

An `f64` stores 1 sign bit, 11 exponent bits, and 52 explicit mantissa bits (plus 1 implicit leading bit), giving 53 bits of precision. That means `f64` can represent every integer up to

$$2^{53} = 9{,}007{,}199{,}254{,}740{,}992 \approx 9.007 \times 10^{15}$$

exactly. Past $2^{53}$, the gap between adjacent representable `f64` values—one **ULP** (unit in the last place)—jumps from $1$ to $2$. Only even integers exist in $[2^{53}, 2^{54})$. In general, inside the binade $[2^e, 2^{e+1})$, the spacing is:

$$\operatorname{ulp}(x) = 2^{e - 52}$$

Now suppose we convolve two polynomials $A(x)$ and $B(x)$ of degree $d$ with non-negative integer coefficients bounded by $M$, padded to length $n$ (so $d + 1 \approx n / 2$). Two things go wrong as $n \cdot M^2$ approaches $2^{53}$:

1. **Output representability:** The largest product coefficient is $c_{\max} \le (d + 1) M^2 \approx \frac{n}{2} M^2$. Once $c_{\max} \ge 2^{53}$, `f64` literally cannot hold the exact integer answer—rounding fails even if every intermediate operation were infinitely accurate.
2. **Frequency-domain error leakage:** During the forward FFT, the $k = 0$ (DC) bin accumulates $A(1) = \sum a_i \approx (d + 1) M$. After pointwise multiplication, $C(1) = A(1)B(1) \approx (d + 1)^2 M^2$. Its rounding error is on the order of $2^{-53} \cdot (d + 1)^2 M^2$ per butterfly layer. When the inverse FFT divides by $n$, that error is scaled by $1/n$ and injected into **every** output coefficient $c_k$, contributing an absolute error proportional to:

$$\frac{1}{n} \cdot 2^{-53} \cdot (d + 1)^2 M^2 \approx \frac{n M^2}{4 \cdot 2^{53}}$$

To recover exact integers via `.round()`, the total absolute error must stay strictly below $0.5$. That gives the standard rule of thumb: **$n \cdot M^2 < 2^{53}$** as the absolute ceiling (and keeping $n \cdot M^2 \lesssim 2^{50} \approx 10^{15}$ in practice to leave room for the $O(\log n)$ accumulated rounding steps).

#### Concrete Precision Breakdown: $d = 10^5$, $M = 10^6$

Let us calculate exactly what happens when we multiply two degree-$10^5$ polynomials whose coefficients are all around $M = 10^6$.

- Each polynomial has $d + 1 = 100{,}001$ coefficients.
- The product has degree $200{,}000$ ($200{,}001$ coefficients), so we pad to the smallest power of two above $200{,}001$: $n = 2^{18} = 262{,}144$.
- Our rough ceiling indicator is $n \cdot M^2 = 262{,}144 \times 10^{12} \approx 2.62 \times 10^{17}$, already **29 times** past $2^{53}$.

Now check the exact ULP failure at two points in the computation:

1. **At the peak output coefficient ($k = 100{,}000$):**
   $$c_{\max} = 100{,}001 \times (10^6)^2 = 1.00001 \times 10^{17}$$
   This sits inside $[2^{56}, 2^{57})$, since $2^{56} = 72{,}057{,}594{,}037{,}927{,}936$ and $2^{57} = 144{,}115{,}188{,}075{,}855{,}872$. Therefore:
   $$\operatorname{ulp}(c_{\max}) = 2^{56 - 52} = 2^4 = 16$$
   Near $c_{\max}$, **only multiples of 16 exist as `f64` numbers.** Representation rounding alone introduces errors up to $\pm 8$—sixteen times larger than the $\pm 0.5$ tolerance needed for exact integer recovery.

2. **At the DC frequency bin ($C(1) = A(1)B(1)$):**
   $$A(1) = B(1) = 100{,}001 \times 10^6 = 1.00001 \times 10^{11}$$
   $$C(1) = A(1)B(1) \approx 1.00002 \times 10^{22}$$
   Since $2^{73} \approx 9.445 \times 10^{21} < C(1) < 1.889 \times 10^{22} \approx 2^{74}$, the spacing at $C(1)$ is:
   $$\operatorname{ulp}(C(1)) = 2^{73 - 52} = 2^{21} = 2{,}097{,}152$$
   Even a single half-ULP rounding error on $C(1)$ is up to $2^{20} = 1{,}048{,}576$. During the inverse FFT, $C(1)$ enters every output coefficient $c_k = \frac{1}{n} \sum_{j=0}^{n-1} C(\omega_n^j) \omega_n^{-jk}$ with weight $1/n = 2^{-18}$. That single bin alone leaks up to
   $$\frac{2^{20}}{2^{18}} = 4$$
   units of error directly into **every** coefficient—corrupting even $c_0 = a_0 b_0 = 10^{12}$, which is thousands of times smaller than $2^{53}$! Across 36 total forward and inverse butterfly passes, the actual errors climb into the tens.

And notice that $M = 10^6$ is tiny compared to typical modular arithmetic problems where coefficients sit around $10^9$ (pushing $n \cdot M^2$ past $10^{23}$). Even 80-bit `long double` ($2^{64} \approx 1.84 \times 10^{19}$) cannot survive that. To multiply polynomials with large integer coefficients *exactly*, we have to leave floating point behind altogether.

<!-- PAGE 10 -->

## Banishing Floating Point: The Number Theoretic Transform (NTT)

### The Minimal Algebraic Ingredients of FFT

To leave floating point behind, we have to ask a blunt question: if we throw away `f64`, $\cos$, $\sin$, and the entire complex plane, what actually breaks in the FFT?

The answer is surprising: **nothing.**

Think of the FFT algorithm the way you would think of a generic Rust function. Earlier, we instantiated it with `Complex` because geometry on the unit circle gave us an intuitive way to discover the roots of unity. But if you look back at every proof we wrote—the divide-and-conquer split, the recursion, and the Vandermonde inverse—not a single step truly required angles, lengths, or continuous numbers.

All the algorithm actually requires is a commutative ring (a number system with well-behaved addition and multiplication) that provides two things for our transform size $n = 2^m$:

1. A **primitive $n$-th root of unity** $\omega_n$.
2. A **multiplicative inverse** $n^{-1}$ for $n$.

If we work inside a **field**—a commutative ring where every nonzero element has a multiplicative inverse, and therefore $a \cdot b = 0$ forces $a = 0$ or $b = 0$ (no zero divisors)—the definition is especially clean. An element $\omega$ in a field $F$ is a **primitive $n$-th root of unity** if:

1. $\omega^n = 1$, and
2. $\omega^k \neq 1$ for every integer $1 \le k < n$.

Notice also that $\omega$ is automatically invertible: since $\omega \cdot \omega^{n-1} = \omega^n = 1$, its inverse is simply $\omega^{-1} = \omega^{n-1}$.

#### Auditing the Four Properties

Let us audit every single property our forward and inverse FFT proofs relied on, and verify each one using nothing but elementary algebra—no $\pi$, no trigonometry, and no complex conjugation.

**1. The Negation Property ($\omega^{k + n/2} = -\omega^k$)**

We needed opposite evaluation points so the even/odd split produces the butterfly $(u + t, u - t)$. For any even $n \ge 2$, start from $\omega^n = 1$ and factor the difference of squares:

$$\omega^n - 1 = (\omega^{n/2} - 1)(\omega^{n/2} + 1) = 0$$

Because $\omega$ is primitive and $1 \le n/2 < n$, we know $\omega^{n/2} \neq 1$, so the first factor is nonzero. In a field, a product of two elements can only be zero if one of them is zero. Therefore:

$$\omega^{n/2} + 1 = 0 \implies \omega^{n/2} = -1$$

Multiplying both sides by $\omega^k$ gives $\omega^{k + n/2} = -\omega^k$. That single factorization replaces all the half-turn geometry on the unit circle.

**2. The Halving Lemma**

We needed the squares of the $n$ evaluation points to collapse into a valid size-$(n/2)$ problem so the recursion keeps going.

Set $\omega' = \omega^2$. Check the two conditions for primitivity at size $n/2$:

- $(\omega')^{n/2} = (\omega^2)^{n/2} = \omega^n = 1$.
- For any $1 \le k < n/2$, we have $2 \le 2k < n$, so $(\omega')^k = \omega^{2k} \neq 1$ because $\omega$ is primitive.

So $\omega^2$ is a primitive $(n/2)$-th root of unity. Moreover, for any $0 \le k < n/2$, the Negation Property gives:

$$(\omega^{k + n/2})^2 = (-\omega^k)^2 = (\omega^k)^2 = (\omega^2)^k$$

The $n$ squares $\{(\omega^0)^2, (\omega^1)^2, \dots, (\omega^{n-1})^2\}$ collapse to the $n/2$ powers of $\omega^2$, each appearing exactly twice. Because $n$ is a power of two, this argument repeats cleanly down to $n = 1$ (where $\omega_1 = 1$).

**3. Geometric Series Cancellation (Orthogonality)**

In $\mathbb{C}$, we inverted the Vandermonde matrix $V_n$ (with entry $(j, k) = \omega^{jk}$) using its conjugate $\overline{V_n}$. Look closely, though: we never used complex conjugation for its own sake. We only used the fact that $\overline{\omega} = \omega^{-1}$ on the unit circle.

In a general field, replace $\overline{V_n}$ with the matrix $W_n$ whose entry $(j, k)$ is $\omega^{-jk}$. Entry $(j, k)$ of the product $V_n W_n$ is:

$$(V_n W_n)_{j, k} = \sum_{m=0}^{n-1} \omega^{jm} \omega^{-mk} = \sum_{m=0}^{n-1} \left(\omega^{j - k}\right)^m$$

There are two cases:

- **Diagonal ($j = k$):** Every term is $\omega^0 = 1$, so the sum is $\underbrace{1 + 1 + \dots + 1}_{n \text{ times}} = n$.
- **Off-diagonal ($j \neq k$):** Let $r = \omega^{j - k}$. Since $0 \le j, k < n$ and $j \neq k$, the exponent $j - k$ is nonzero and lies strictly between $-n$ and $n$. If $j > k$, then $1 \le j - k < n$, so $r \neq 1$ by primitivity. If $j < k$, then $r = \omega^{j - k} = \omega^{n + (j - k)}$ with $1 \le n + j - k < n$, so again $r \neq 1$. Meanwhile, $r^n = (\omega^n)^{j - k} = 1^{j - k} = 1$. Now multiply the sum by $(r - 1)$:

$$(r - 1) \sum_{m=0}^{n-1} r^m = r^n - 1 = 0$$

Since $r - 1 \neq 0$ and there are no zero divisors, the sum itself must be $0$.

Thus $V_n W_n = n I_n$. Notice also that $\omega^{-1}$ is itself a primitive $n$-th root of unity: $(\omega^{-1})^n = (\omega^n)^{-1} = 1$, and if $(\omega^{-1})^k = 1$ for some $1 \le k < n$, multiplying both sides by $\omega^k$ would force $\omega^k = 1$, contradicting the primitivity of $\omega$. That means multiplying by $W_n$ runs the exact same FFT algorithm with $\omega$ replaced by $\omega^{-1}$.

**4. Division by $n$**

To turn $V_n W_n = n I_n$ into $V_n^{-1} = n^{-1} W_n$, we need $n$ to be invertible in our field (meaning $n \neq 0$ in $F$). Once $n^{-1}$ exists, scaling the inverse transform by $n^{-1}$ recovers the exact original coefficients.

That completes the audit. Every theorem from the complex FFT has been reduced to pure ring and field axioms.

#### Why Everything Holds Verbatim in $\mathbb{Z}_p$

Now swap out $\mathbb{C}$ for the finite field $\mathbb{Z}_p = \{0, 1, \dots, p - 1\}$ of integers modulo a prime $p$. Because $p$ is prime, every nonzero element $a \in \mathbb{Z}_p$ satisfies $\gcd(a, p) = 1$, so it has a unique multiplicative inverse modulo $p$, and $ab \equiv 0 \pmod p$ implies $a \equiv 0$ or $b \equiv 0 \pmod p$. In short, $\mathbb{Z}_p$ is a genuine field—and its arithmetic is 100% exact integer math with zero rounding error.

When does $\mathbb{Z}_p$ satisfy our two requirements for a size-$n$ transform? **Whenever $n$ divides $p - 1$.**

- **$n^{-1}$ exists:** Because $n \mid (p - 1)$ and $n \ge 1$, we have $1 \le n \le p - 1 < p$. Therefore $n \not\equiv 0 \pmod p$, so $n^{-1} \bmod p$ is guaranteed to exist.
- **A primitive $n$-th root of unity exists:** A foundational result of number theory states that the multiplicative group $\mathbb{Z}_p^\times = \{1, 2, \dots, p - 1\}$ is cyclic of order $p - 1$. That means there exists at least one generator $g \in \mathbb{Z}_p^\times$ (called a **primitive root modulo $p$**) whose powers $g^0, g^1, \dots, g^{p-2}$ visit every nonzero residue modulo $p$ exactly once. In particular, $g^{p-1} \equiv 1 \pmod p$, and $g^t \not\equiv 1 \pmod p$ for all $1 \le t < p - 1$.

Now assume $n \mid (p - 1)$ and define:

$$\omega_n = g^{(p - 1)/n} \bmod p$$

Check both primitivity conditions:

1. $\omega_n^n \equiv \left(g^{(p - 1)/n}\right)^n = g^{p - 1} \equiv 1 \pmod p$.
2. For any $1 \le k < n$, the exponent $k \cdot \frac{p - 1}{n}$ satisfies $1 \le k \cdot \frac{p - 1}{n} < p - 1$. Since $g$ has order $p - 1$, $\omega_n^k \equiv g^{k(p - 1)/n} \not\equiv 1 \pmod p$.

So $\omega_n$ is a primitive $n$-th root of unity in $\mathbb{Z}_p$. (Conversely, by Lagrange's theorem, the order of any element in $\mathbb{Z}_p^\times$ must divide $p - 1$, so if $n \nmid (p - 1)$, no primitive $n$-th root of unity can exist in $\mathbb{Z}_p$.)

Because $\mathbb{Z}_p$ is a field containing both $\omega_n$ and $n^{-1}$, all four audited properties—Negation, Halving, Geometric Series Cancellation, and Division by $n$—hold verbatim. Running the exact same butterfly algorithm over $\mathbb{Z}_p$ instead of $\mathbb{C}$ is what we call the **Number Theoretic Transform (NTT)**.

#### Side-by-Side: 4-th Roots of Unity in $\mathbb{C}$ vs. $\mathbb{Z}_{17}$

Let us make this concrete with $n = 4$ and the prime $p = 17$. Since $p - 1 = 16$ is divisible by $4$, $\mathbb{Z}_{17}$ must contain a primitive $4$-th root of unity.

Take $\omega_4 = 4 \in \mathbb{Z}_{17}$ (you can obtain it directly from the primitive root $g = 6$, since $6^4 = 1296 = 76 \cdot 17 + 4 \equiv 4 \pmod{17}$). Computing its powers modulo $17$:

- $4^0 = 1$
- $4^1 = 4$
- $4^2 = 16 \equiv -1 \pmod{17}$
- $4^3 = 64 = 3 \cdot 17 + 13 \equiv 13 \equiv -4 \pmod{17}$
- $4^4 = 256 = 15 \cdot 17 + 1 \equiv 1 \pmod{17}$

Compare these side-by-side with the complex $4$-th roots of unity generated by $\omega_4 = i$:

| Power $k$ | In $\mathbb{C}$ ($\omega_4 = i$) | In $\mathbb{Z}_{17}$ ($\omega_4 = 4$) | Role |
| :---: | :---: | :---: | :--- |
| $k = 0$ | $1$ | $1$ | Identity |
| $k = 1$ | $i$ | $4$ | Primitive $4$-th root |
| $k = 2$ | $-1$ | $16 \equiv -1$ | Negation of $k = 0$ |
| $k = 3$ | $-i$ | $13 \equiv -4$ | Negation of $k = 1$ (and $\omega_4^{-1}$) |

Now verify every one of our four properties on $\{1, 4, 16, 13\}$ modulo $17$:

1. **Negation Property:** We have $4^2 = 16 \equiv -1 \pmod{17}$. Just as $\{1, i, -1, -i\}$ splits into opposite pairs $(1, -1)$ and $(i, -i)$, the modular roots split into $(1, 16)$ and $(4, 13)$, since $1 + 16 = 17 \equiv 0 \pmod{17}$ and $4 + 13 = 17 \equiv 0 \pmod{17}$.
2. **Halving Lemma:** Square every element of $\{1, 4, 16, 13\}$ modulo $17$:
   - $1^2 = 1$
   - $4^2 = 16$
   - $16^2 = 256 = 15 \cdot 17 + 1 \equiv 1 \pmod{17}$
   - $13^2 = 169 = 9 \cdot 17 + 16 \equiv 16 \pmod{17}$

   The four roots collapse to $\{1, 16\} = \{1, -1\}$, each appearing twice—the exact $2$-nd roots of unity in $\mathbb{Z}_{17}$, generated by $\omega_2 = 4^2 = 16$. Squaring once more yields $\{1^2, 16^2\} = \{1, 1\}$, collapsing to $\{1\}$.
3. **Geometric Series Cancellation:** Even though there is no unit circle for vectors to balance around, the sums still vanish modulo $17$:
   - For $j - k = 1$ ($r = 4$): $1 + 4 + 16 + 13 = 34 = 2 \cdot 17 \equiv 0 \pmod{17}$.
   - For $j - k = 2$ ($r = 16$): $1 + 16 + 1 + 16 = 34 \equiv 0 \pmod{17}$.
   - For $j - k = 3$ ($r = 13$): $1 + 13 + 16 + 4 = 34 \equiv 0 \pmod{17}$.
   - For $j = k$ ($r = 1$): $1 + 1 + 1 + 1 = 4 \pmod{17}$.

   And notice the inverse root: $4 \cdot 13 = 52 = 3 \cdot 17 + 1 \equiv 1 \pmod{17}$, so $\omega_4^{-1} = 13 \equiv -4 \pmod{17}$—the exact modular counterpart of $i^{-1} = -i$.
4. **Division by $n = 4$:** By the same product $4 \cdot 13 = 52 \equiv 1 \pmod{17}$, we have $4^{-1} \equiv 13 \pmod{17}$. Instead of dividing by $4.0$ in floating point, the inverse transform simply multiplies every entry by $13 \pmod{17}$.

Look at what we just gained: the exact algebraic skeleton of FFT, running completely inside integer arithmetic with zero precision loss. Next, we will see which primes give us enough powers of two for real-world polynomial sizes and run a full modular multiplication from start to finish.

<!-- PAGE 11 -->

### NTT-Friendly Primes and Exact Modular Convolution

In the previous section, we proved that $\mathbb{Z}_p$ supports a size-$n$ Number Theoretic Transform if and only if $n$ divides $p - 1$. Because our radix-2 algorithm operates on power-of-two sizes $n = 2^m$ (and recursively touches every smaller power of two down to $1$), we need a prime $p$ whose predecessor $p - 1$ is divisible by a large power of two.

Primes of the form

$$p = c \cdot 2^k + 1$$

where $c$ is a positive odd integer and $k$ is large, are called **NTT-friendly primes** (also known as Proth primes when $c < 2^k$). Once you know a single primitive root $g$ modulo $p$, you can generate an exact primitive $n$-th root of unity for *every* power of two $n = 2^m \le 2^k$:

$$\omega_n = g^{(p - 1) / n} \bmod p = g^{c \cdot 2^{k - m}} \bmod p$$

Notice how cleanly these roots nest across butterfly stages:

$$\omega_n^2 = \left(g^{(p - 1)/n}\right)^2 = g^{(p - 1)/(n/2)} = \omega_{n/2} \pmod p$$

Every stage of the iterative FFT drops straight into $\mathbb{Z}_p$. Even better, the floating-point rounding drift we had to guard against earlier vanishes completely: updating the twiddle factor via $w \leftarrow (w \cdot \omega_{\text{len}}) \bmod p$ inside the inner loop is 100% exact integer arithmetic.

#### Why $998244353$ Is Everywhere in Competitive Programming

If you have solved enough Codeforces problems, you have seen the oddly specific modulus $998244353$ hundreds of times. It is not arbitrary—it is engineered for NTT.

Factor $998244353 - 1$:

$$998244353 = 119 \cdot 2^{23} + 1$$

Here $c = 119 = 7 \cdot 17$, $k = 23$, and $g = 3$ is a primitive root modulo $998244353$. Four properties make it the sweet spot for competitive programming:

1. **Massive transform ceiling:** $2^{23} = 8{,}388{,}608$, so it supports multiplying two polynomials of degree up to roughly $4 \times 10^6$ without running out of roots of unity.
2. **Fits in 32 bits, squares cleanly in 64 bits:** Because $p < 10^9 < 2^{30}$, adding two reduced residues never overflows a signed 32-bit integer, and multiplying two residues gives at most $(p - 1)^2 \approx 9.96 \times 10^{17} < 2^{63} - 1$. Every modular product fits natively in `u64` (or `i64`) with no `u128` overhead.
3. **Tiny primitive root:** $g = 3$ is easy to remember and verify.
4. **Large enough for modular-answer problems:** Sitting just below $10^9$, it plays the same role as $10^9 + 7$ while letting problem setters allow fast NTT solutions.

#### Hand-Tracing a Complete $n = 4$ NTT Multiplication Modulo $17$

Let us run a full polynomial multiplication from start to finish with exact integer math. We will multiply

$$A(x) = 1 + 2x \quad \text{and} \quad B(x) = 3 + x$$

modulo $p = 17$, using transform size $n = 4$ (the smallest power of two strictly greater than $\deg(A) + \deg(B) = 2$).

First, check our prime and constants:

- $p = 17 = 1 \cdot 2^4 + 1$ ($c = 1, k = 4$), which supports transforms up to size $2^4 = 16$.
- Take primitive root $g = 3$. Since the only prime divisor of $p - 1 = 16$ is $2$, checking $3^{16/2} \not\equiv 1 \pmod{17}$ suffices: $3^4 = 81 = 4 \cdot 17 + 13 \equiv 13 \pmod{17}$, so $3^8 \equiv 13^2 = 169 = 9 \cdot 17 + 16 \equiv -1 \pmod{17}$. Thus $g = 3$ truly has order $16$.
- **Forward $4$-th root:** $\omega_4 = 3^{(17 - 1)/4} = 3^4 \equiv 13 \pmod{17}$. (In the previous section we used $\omega_4 = 4$ from $g = 6$; here $g = 3$ gives the other primitive $4$-th root, $13$. Either primitive root works identically.)
- **Inverse $4$-th root:** $\omega_4^{-1} = \omega_4^3 \equiv 13 \cdot 16 = 208 = 12 \cdot 17 + 4 \equiv 4 \pmod{17}$. Check: $13 \cdot 4 = 52 = 3 \cdot 17 + 1 \equiv 1 \pmod{17}$.
- **Scaling inverse:** By the same product, $4^{-1} \equiv 13 \pmod{17}$.

Now zero-pad both coefficient vectors to length $n = 4$:

$$A = [1, 2, 0, 0], \qquad B = [3, 1, 0, 0]$$

We will execute the exact iterative butterfly algorithm (bit-reversal, then stages $\text{len} = 2$ and $\text{len} = 4$) modulo $17$.

**Step 1: Forward NTT of $A = [1, 2, 0, 0]$ (using $\omega_4 = 13$)**

1. **Bit-reversal** (for $n = 4$, swap indices $1$ and $2$):
   $$[1, 0, 2, 0]$$
2. **Stage $\text{len} = 2$** (half $= 1$, single twiddle $w = \omega_2^0 = 1$):
   - Indices $(0, 1)$: $u = 1, v = 0, t = 1 \cdot 0 = 0 \implies (1 + 0, 1 - 0) = (1, 1)$.
   - Indices $(2, 3)$: $u = 2, v = 0, t = 1 \cdot 0 = 0 \implies (2 + 0, 2 - 0) = (2, 2)$.
   - State: $[1, 1, 2, 2]$.
3. **Stage $\text{len} = 4$** (half $= 2$, $\omega_{\text{len}} = 13$, twiddles $w \in \{1, 13\}$):
   - $j = 0, w = 1$ on $(0, 2)$: $u = 1, v = 2, t = 1 \cdot 2 = 2$.
     - $a[0] = (1 + 2) \bmod 17 = 3$
     - $a[2] = (1 - 2) \bmod 17 = 16$
   - $j = 1, w = 13$ on $(1, 3)$: $u = 1, v = 2, t = (13 \cdot 2) \bmod 17 = 9$.
     - $a[1] = (1 + 9) \bmod 17 = 10$
     - $a[3] = (1 - 9) \bmod 17 = 9$

So $\text{NTT}(A) = [3, 10, 16, 9]$. (Sanity check: evaluating $1 + 2x$ at $x \in \{1, 13, 16, 4\}$ gives $3, 27 \equiv 10, 33 \equiv 16, 9$.)

**Step 2: Forward NTT of $B = [3, 1, 0, 0]$ (using $\omega_4 = 13$)**

1. **Bit-reversal:** $[3, 0, 1, 0]$.
2. **Stage $\text{len} = 2$** ($w = 1$): $(3, 0) \to (3, 3)$ and $(1, 0) \to (1, 1)$, giving $[3, 3, 1, 1]$.
3. **Stage $\text{len} = 4$** ($\omega_{\text{len}} = 13$):
   - $j = 0, w = 1$ on $(0, 2)$: $u = 3, v = 1, t = 1 \implies b[0] = 4,\ b[2] = 2$.
   - $j = 1, w = 13$ on $(1, 3)$: $u = 3, v = 1, t = 13 \implies b[1] = (3 + 13) \bmod 17 = 16,\ b[3] = (3 - 13) \bmod 17 = 7$.

So $\text{NTT}(B) = [4, 16, 2, 7]$.

**Step 3: Pointwise multiplication modulo $17$**

- $C[0] = (3 \cdot 4) \bmod 17 = 12$
- $C[1] = (10 \cdot 16) \bmod 17 = 160 \bmod 17 = 7$
- $C[2] = (16 \cdot 2) \bmod 17 = 32 \bmod 17 = 15$
- $C[3] = (9 \cdot 7) \bmod 17 = 63 \bmod 17 = 12$

Thus $\text{NTT}(C) = [12, 7, 15, 12]$.

**Step 4: Inverse NTT of $[12, 7, 15, 12]$ (using $\omega_4^{-1} = 4$ and $4^{-1} = 13$)**

1. **Bit-reversal** (swap indices $1$ and $2$):
   $$[12, 15, 7, 12]$$
2. **Stage $\text{len} = 2$** ($w = 1$):
   - Indices $(0, 1)$: $u = 12, v = 15, t = 15 \implies (27 \bmod 17,\ (-3) \bmod 17) = (10, 14)$.
   - Indices $(2, 3)$: $u = 7, v = 12, t = 12 \implies (19 \bmod 17,\ (-5) \bmod 17) = (2, 12)$.
   - State: $[10, 14, 2, 12]$.
3. **Stage $\text{len} = 4$** ($\omega_{\text{len}} = \omega_4^{-1} = 4$, twiddles $w \in \{1, 4\}$):
   - $j = 0, w = 1$ on $(0, 2)$: $u = 10, v = 2, t = 2$.
     - $c[0] = (10 + 2) \bmod 17 = 12$
     - $c[2] = (10 - 2) \bmod 17 = 8$
   - $j = 1, w = 4$ on $(1, 3)$: $u = 14, v = 12, t = (4 \cdot 12) \bmod 17 = 48 \bmod 17 = 14$.
     - $c[1] = (14 + 14) \bmod 17 = 28 \bmod 17 = 11$
     - $c[3] = (14 - 14) \bmod 17 = 0$
   - Unscaled state: $[12, 11, 8, 0]$.
4. **Final scaling by $4^{-1} = 13 \pmod{17}$:**
   - $c[0] = (12 \cdot 13) \bmod 17 = 156 \bmod 17 = 3$
   - $c[1] = (11 \cdot 13) \bmod 17 = 143 \bmod 17 = 7$
   - $c[2] = (8 \cdot 13) \bmod 17 = 104 \bmod 17 = 2$
   - $c[3] = (0 \cdot 13) \bmod 17 = 0$

We recover $(3, 7, 2, 0)$—the exact coefficients of $(1 + 2x)(3 + x) = 3 + 7x + 2x^2$, without a single floating-point operation.

#### Iterative NTT in Rust

Compare the iterative NTT below with the iterative floating-point FFT from the previous section. The skeleton is identical: bit-reversal, $\log_2 n$ bottom-up butterfly stages, and a final scaling pass on the inverse. Only the scalar operations change.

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
    if n <= 1 {
        return;
    }
    debug_assert!(n.is_power_of_two());
    debug_assert!((MOD - 1) % n as u64 == 0);

    // 1. Bit-reversal permutation
    let log_n = n.trailing_zeros();
    for i in 0..n {
        let j = i.reverse_bits() >> (usize::BITS - log_n);
        if i < j {
            a.swap(i, j);
        }
    }

    // 2. Bottom-up in-place butterfly stages
    let mut len = 2;
    while len <= n {
        let half = len / 2;
        let mut wlen = mod_pow(PRIMITIVE_ROOT, (MOD - 1) / len as u64);
        if invert {
            // By Fermat's Little Theorem, x^(MOD - 2) = x^(-1) mod MOD
            wlen = mod_pow(wlen, MOD - 2);
        }

        for i in (0..n).step_by(len) {
            let mut w = 1u64;
            for j in 0..half {
                let u = a[i + j];
                let v = a[i + j + half] * w % MOD;
                a[i + j] = if u + v >= MOD { u + v - MOD } else { u + v };
                a[i + j + half] = if u >= v { u - v } else { u + MOD - v };
                w = w * wlen % MOD;
            }
        }
        len <<= 1;
    }

    // 3. Scale by n^(-1) for the inverse transform
    if invert {
        let inv_n = mod_pow(n as u64, MOD - 2);
        for x in a.iter_mut() {
            *x = *x * inv_n % MOD;
        }
    }
}

fn multiply(a: &[u64], b: &[u64]) -> Vec<u64> {
    if a.is_empty() || b.is_empty() {
        return Vec::new();
    }
    let result_len = a.len() + b.len() - 1;
    let n = result_len.next_power_of_two();

    let mut fa = vec![0u64; n];
    let mut fb = vec![0u64; n];
    for (i, &x) in a.iter().enumerate() {
        fa[i] = x % MOD;
    }
    for (i, &x) in b.iter().enumerate() {
        fb[i] = x % MOD;
    }

    ntt(&mut fa, false);
    ntt(&mut fb, false);
    for i in 0..n {
        fa[i] = fa[i] * fb[i] % MOD;
    }
    ntt(&mut fa, true);
    fa.truncate(result_len);
    fa
}
```

Notice two small implementation details that pay off in practice:

- `i.reverse_bits() >> (usize::BITS - log_n)` computes the exact same bit-reversal index as the `rev[]` DP table from earlier, in a single CPU instruction (`rbit` on ARM, or a short bit-swap sequence on x86), while the early return for `n <= 1` avoids a shift-overflow panic when `log_n == 0`.
- Modular addition and subtraction use a branchless-friendly single subtraction/addition instead of `% MOD`, avoiding expensive integer division in the hot butterfly loop.

#### Handling Arbitrary Moduli Like $10^9 + 7$

What if a problem demands the answer modulo $M = 10^9 + 7$ (or an arbitrary composite modulus)? You cannot run NTT directly modulo $10^9 + 7$, because:

$$10^9 + 7 - 1 = 10^9 + 6 = 2 \cdot 500{,}000{,}003$$

Since $500{,}000{,}003$ is odd, the highest power of two dividing $p - 1$ is $2^1 = 2$. At most, $\mathbb{Z}_{10^9 + 7}$ supports a size-$2$ NTT—completely unusable for real polynomials.

Two standard techniques bypass this obstacle cleanly:

**1. Base-$2^{15}$ Coefficient Splitting (Split-FFT)**

Pick a split base $B = 2^{15} = 32{,}768$ (so $B^2 = 2^{30} > 10^9 + 7$). Write each polynomial as a low half and a high half:

$$A(x) = A_0(x) + B \cdot A_1(x), \qquad B(x) = B_0(x) + B \cdot B_1(x)$$

where every coefficient of $A_0, A_1, B_0, B_1$ lies in $[0, B - 1]$. Expanding the product gives:

$$A(x) B(x) = A_0(x) B_0(x) + B \Big(A_0(x) B_1(x) + A_1(x) B_0(x)\Big) + B^2 A_1(x) B_1(x)$$

Why does this restore floating-point FFT? Because every split coefficient is strictly less than $2^{15}$, each half-convolution of size $n \le 2^{20}$ produces exact integers bounded by $n \cdot (2^{15})^2 \le 2^{50} < 2^{53}$—comfortably inside the 53-bit `f64` mantissa ceiling. You run floating-point FFTs on the halves, round each of the three coefficient arrays to exact 64-bit integers, and recombine them modulo $M$: $(c_0 + B \cdot c_1 + B^2 \cdot c_2) \bmod M$.

**2. Three NTT Primes + Chinese Remainder Theorem (CRT)**

If you want zero floating point altogether, choose three distinct NTT-friendly primes whose product exceeds the largest possible exact integer coefficient $n \cdot (M - 1)^2$. A classic trio (all with primitive root $g = 3$) is:

- $p_1 = 998244353 = 119 \cdot 2^{23} + 1$
- $p_2 = 167772161 = 5 \cdot 2^{25} + 1$
- $p_3 = 469762049 = 7 \cdot 2^{26} + 1$

Their product is $p_1 p_2 p_3 \approx 7.87 \times 10^{25}$. For $M = 10^9 + 7$ and $n \le 10^6$, the maximum unreduced output coefficient is at most $10^6 \cdot (10^9 + 6)^2 \approx 10^{24} \ll p_1 p_2 p_3$. Run three independent NTTs modulo $p_1$, $p_2$, and $p_3$, then reconstruct the unique exact coefficient $c_i \in [0, p_1 p_2 p_3)$ via the Chinese Remainder Theorem—typically using Garner's algorithm so you reduce directly modulo $M$ without needing big integers.

With both FFT and NTT completely demystified from algebra down to the metal, only one piece remains: learning to recognize when a seemingly unrelated algorithmic problem is secretly a convolution.

<!-- PAGE 12 -->

## Spotting Convolutions in the Wild

### The Index-Sum Signature ($i + j = k$): Counting and Generating Functions

In a contest problem, nobody announces, "Please multiply these two polynomials." Instead, you see an aggregation over pairs of indices whose sum is fixed:

$$C[k] = \sum_{i + j = k} A[i] \cdot B[j]$$

Whenever this formula appears, you are staring at polynomial multiplication in disguise. Encode the two arrays as formal polynomials:

$$A(x) = \sum_{i} A[i] x^i, \qquad B(x) = \sum_{j} B[j] x^j$$

When you multiply $A(x)$ and $B(x)$, every pair of terms multiplies its coefficients and adds its exponents:

$$(A[i] x^i)(B[j] x^j) = (A[i] \cdot B[j]) x^{i + j}$$

Collecting all terms with the same power $x^k$ automatically sums $A[i] \cdot B[j]$ over every pair $(i, j)$ satisfying $i + j = k$. That means $C[k]$ is literally the coefficient of $x^k$ in $C(x) = A(x)B(x)$.

This perspective is the heart of **ordinary generating functions (OGFs)**. Here, $x$ is just a formal bookkeeping tag—you never need to evaluate $A(x)$ at a meaningful number outside of FFT or NTT. Memorize the three-part translation:

- **Exponents** track additive quantities (values, weights, sizes, costs).
- **Coefficients** track counts or DP weights.
- **Polynomial multiplication** combines two independent choices whose quantities add up.

#### Pattern 1: Sumsets and Pair-Sum Counting

Suppose you have two multisets of non-negative integers, $S_1$ and $S_2$, and you want to know how many ordered pairs $(u, v) \in S_1 \times S_2$ sum to $k$, for every $k$ at once. A brute-force nested loop costs $O(|S_1| \cdot |S_2|)$.

Instead, let $A[i]$ be the multiplicity of $i$ in $S_1$, and $B[j]$ be the multiplicity of $j$ in $S_2$. Then the number of ordered pairs summing to $k$ is $\sum_{i+j=k} A[i] \cdot B[j]$—the coefficient of $x^k$ in $A(x)B(x)$.

Let us work through a concrete example with multisets

$$S_1 = \{1, 2, 2, 4\}, \qquad S_2 = \{0, 2, 3\}$$

First, encode each multiset by placing its frequencies in the coefficients and its element values in the exponents:

$$A(x) = x + 2x^2 + x^4$$
$$B(x) = 1 + x^2 + x^3$$

Now expand the product term by term:

$$\begin{aligned}
A(x)B(x) &= x(1 + x^2 + x^3) + 2x^2(1 + x^2 + x^3) + x^4(1 + x^2 + x^3) \\
&= (x + x^3 + x^4) + (2x^2 + 2x^4 + 2x^5) + (x^4 + x^6 + x^7) \\
&= x + 2x^2 + x^3 + 4x^4 + 2x^5 + x^6 + x^7
\end{aligned}$$

Look at the coefficient of $x^4$: it is $4$. Let us check all pairs from $S_1 \times S_2$ that sum to $4$ (distinguishing the two copies of $2$ in $S_1$ as $2_1$ and $2_2$):

- $i = 1, j = 3$: $(1, 3)$ — contributes $A[1] B[3] = 1 \cdot 1 = 1$
- $i = 2, j = 2$: $(2_1, 2)$ and $(2_2, 2)$ — contributes $A[2] B[2] = 2 \cdot 1 = 2$
- $i = 4, j = 0$: $(4, 0)$ — contributes $A[4] B[0] = 1 \cdot 1 = 1$

That gives $1 + 2 + 1 = 4$ ordered pairs, matching the coefficient of $x^4$ exactly. As a quick sanity check, summing all coefficients of $A(x)B(x)$ yields $1 + 2 + 1 + 4 + 2 + 1 + 1 = 12 = |S_1| \cdot |S_2|$, confirming every pair is accounted for.

Notice how the bottleneck changes: FFT/NTT runs in $O(V \log V)$ where $V = \max(S_1) + \max(S_2)$, completely independent of $|S_1|$ and $|S_2|$. Even if each multiset holds $10^6$ elements drawn from $[0, 10^5]$, one convolution solves all sums in milliseconds.

Two common variations fit the exact same mold:

- **Negative elements:** If values lie in $[-M, M]$, add $M$ to every element before encoding so all exponents are non-negative. In the resulting product, coefficient $k$ corresponds to true sum $k - 2M$.
- **Unordered pairs of distinct elements from one multiset $S$:** Squaring $A(x)$ counts every ordered pair $(u, v) \in S \times S$, including self-pairs $(u, u)$ where an element pairs with itself. The self-pairs have generating function $A(x^2) = \sum_i A[i] x^{2i}$. Subtracting them and dividing by $2$ gives the exact counts of unordered pairs of distinct indices:

$$\frac{A(x)^2 - A(x^2)}{2}$$

For $S_1 = \{1, 2, 2, 4\}$, we get $A(x)^2 = x^2 + 4x^3 + 4x^4 + 2x^5 + 4x^6 + x^8$ and $A(x^2) = x^2 + 2x^4 + x^8$, so $\frac{1}{2}(A(x)^2 - A(x^2)) = 2x^3 + x^4 + x^5 + 2x^6$. Indeed, the $\binom{4}{2} = 6$ unordered pairs are $\{1, 2_1\}, \{1, 2_2\}$ (sum $3$), $\{2_1, 2_2\}$ (sum $4$), $\{1, 4\}$ (sum $5$), and $\{2_1, 4\}, \{2_2, 4\}$ (sum $6$).

#### Pattern 2: Subset-Count and Independent DP Transitions

Dynamic programming problems constantly merge two independent subproblems whose sizes, weights, or costs add together:

$$\text{dp}_{\text{merged}}[k] = \sum_{i + j = k} \text{dp}_L[i] \cdot \text{dp}_R[j]$$

This happens when combining two halves of an array, merging child subtrees in a tree DP indexed by subtree size, or counting ways to achieve a target knapsack weight. Each DP table is a polynomial, and the merge transition is a single convolution.

Take **0/1 subset-sum counting**: given $m$ items with positive integer weights $w_1, w_2, \dots, w_m$, how many subsets have total weight $k$ for each $k$?

A single item of weight $w_t$ offers two independent outcomes: skip it (weight $0$, count $1$) or take it (weight $w_t$, count $1$). That single decision is the two-term polynomial

$$P_t(x) = 1 + x^{w_t}$$

If you instead have $c$ identical copies of an item of weight $w$ (bounded knapsack), choosing between $0$ and $c$ copies gives the polynomial $1 + x^w + x^{2w} + \dots + x^{cw}$. Because choices across different items are independent and their weights add, the generating function for all $m$ items combined is simply the product:

$$P(x) = \prod_{t=1}^{m} P_t(x)$$

The coefficient of $x^k$ in $P(x)$ is the exact number of subsets with total weight $k$.

#### Multiplying $m$ Small Polynomials in $O(N \log^2 N)$

That product formula immediately raises an implementation trap. Suppose you need to compute

$$P(x) = \prod_{t=1}^{m} P_t(x)$$

where each polynomial $P_t$ has degree $d_t \ge 1$, and the total degree is $N = \sum_{t=1}^{m} d_t$. (Any degree-$0$ constant polynomials can be multiplied as plain scalars in $O(1)$ before you start, so assuming $d_t \ge 1$ guarantees $m \le N$.)

If you multiply them linearly into a single accumulator—`acc = multiply(acc, P_t)`—performance collapses. Consider $m = N$ items of weight $1$, where every $P_t(x) = 1 + x$. At step $t$, `acc` has degree $t - 1$, so calling FFT/NTT costs $O(t \log t)$. Summing over all $N$ steps gives:

$$\sum_{t=1}^{N} O(t \log t) = O(N^2 \log N)$$

That is strictly *slower* than the $O(N^2)$ schoolbook knapsack DP!

The problem is that you kept feeding the giant growing accumulator into every single convolution. To fix it, organize the multiplications into a balanced merge tree. There are two clean ways to do this, and both run in $O(N \log^2 N)$.

**1. Divide-and-Conquer Product Tree**

Recursively split the slice $[l, r]$ at $\text{mid} = \lfloor (l + r) / 2 \rfloor$, compute the left product $L$ and right product $R$, and return `multiply(L, R)`.

Why is this $O(N \log^2 N)$, even if the degrees $d_t$ are uneven? Look at the recursion tree level by level:

- The tree has depth $\lceil \log_2 m \rceil$.
- At any single depth $\ell$, the active nodes partition the original polynomials $\{P_1, \dots, P_m\}$ into disjoint ranges. Therefore, if the multiplications at depth $\ell$ produce polynomials of degrees $s_1, s_2, \dots, s_r$, their sum is at most $\sum_{i=1}^{r} s_i \le N$.
- The total work at depth $\ell$ is:

$$\sum_{i=1}^{r} O(s_i \log s_i) \le O\!\left(\left(\sum_{i=1}^{r} s_i\right) \log N\right) = O(N \log N)$$

Multiplying $O(N \log N)$ work per level by $\lceil \log_2 m \rceil$ levels yields $O(N \log m \log N) \le O(N \log^2 N)$.

**2. Min-Heap (Smallest-Degrees-First) Merging**

You can do even better in practice with a greedy rule: put all $m$ polynomials into a min-heap ordered by degree. Repeatedly pop the two smallest-degree polynomials, multiply them, and push their product back until one polynomial remains.

To prove its complexity, notice that this merge tree is literally a **Huffman tree** for the leaf weights $d_1, d_2, \dots, d_m$. Each original polynomial $P_t$ contributes its degree $d_t$ to the output degree of every internal merge node above it in the tree—that is, $\text{depth}(t)$ times. Summing over all internal merges $v$ gives:

$$\sum_{\text{merge } v} \deg(v) = \sum_{t=1}^{m} d_t \cdot \text{depth}(t)$$

By the optimality of Huffman coding, the min-heap minimizes this weighted path length over *all* full binary trees on leaves $d_1, \dots, d_m$. In particular, it cannot exceed the weighted path length of a balanced binary tree, where every leaf has $\text{depth}(t) \le \lceil \log_2 m \rceil$:

$$\sum_{\text{merge } v} \deg(v) \le \sum_{t=1}^{m} d_t \lceil \log_2 m \rceil = N \lceil \log_2 m \rceil$$

Since each merge of degree $s_v \le N$ costs $O(s_v \log s_v) \le O(s_v \log N)$, the total runtime is:

$$\sum_{\text{merge } v} O(s_v \log s_v) \le O(\log N) \sum_{\text{merge } v} s_v \le O(N \log m \log N) \le O(N \log^2 N)$$

On skewed inputs—say one huge polynomial of degree $N/2$ and $N/2$ tiny polynomials of degree $1$—the min-heap shines over index-based divide-and-conquer. Divide-and-conquer drags the degree-$N/2$ polynomial through every level of the tree, whereas the min-heap leaves it untouched until the very last merge.

Let us trace both on a concrete subset-sum example with item weights $\{1, 1, 2, 4\}$ (total degree $N = 8$):

$$P_1(x) = 1 + x, \quad P_2(x) = 1 + x, \quad P_3(x) = 1 + x^2, \quad P_4(x) = 1 + x^4$$

- **Worst-order linear ($P_4, P_3, P_2, P_1$):**
  1. $P_4 \cdot P_3$ has degree $4 + 2 = 6$.
  2. Multiply by $P_2$: degree $6 + 1 = 7$.
  3. Multiply by $P_1$: degree $7 + 1 = 8$.
  Total sum of merge degrees: $6 + 7 + 8 = 21$.

- **Min-heap (smallest degrees first):**
  1. Pop degrees $1$ and $1$: $(1 + x)(1 + x) = 1 + 2x + x^2$ (degree $2$). Heap degrees: $\{2, 2, 4\}$.
  2. Pop degrees $2$ and $2$: $(1 + 2x + x^2)(1 + x^2) = 1 + 2x + 2x^2 + 2x^3 + x^4$ (degree $4$). Heap degrees: $\{4, 4\}$.
  3. Pop degrees $4$ and $4$:
     $$(1 + 2x + 2x^2 + 2x^3 + x^4)(1 + x^4) = 1 + 2x + 2x^2 + 2x^3 + 2x^4 + 2x^5 + 2x^6 + 2x^7 + x^8$$
     (degree $8$).
  Total sum of merge degrees: $2 + 4 + 8 = 14$.

Reading the final polynomial gives every subset-sum count at once: there is $1$ subset of weight $0$, $1$ subset of weight $8$, and exactly $2$ subsets for every weight $k \in \{1, 2, \dots, 7\}$ (for instance, weight $4$ comes from $\{4\}$ and $\{1, 1, 2\}$), summing to $1 + 7 \cdot 2 + 1 = 16 = 2^4$ subsets.

#### Min-Heap Product in Rust

Building directly on the `multiply` function from the previous section, the min-heap strategy takes under 25 lines. Notice that we store `(Reverse(len), idx)` in the heap instead of the `Vec<u64>` buffers themselves: that keeps tie-breaking comparisons $O(1)$ and avoids moving vectors around inside the heap.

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
        .map(|(idx, p)| (Reverse(p.len()), idx))
        .collect();

    while heap.len() > 1 {
        let (_, i) = heap.pop().unwrap();
        let (_, j) = heap.pop().unwrap();
        let prod = multiply(&polys[i], &polys[j]);
        // Reuse slot i and immediately drop slot j's buffer
        polys[i] = prod;
        polys[j] = Vec::new();
        heap.push((Reverse(polys[i].len()), i));
    }

    let (_, root) = heap.pop().unwrap();
    std::mem::take(&mut polys[root])
}
```

Every pattern in this section relied on the same algebraic heartbeat: combining indices whose *sum* $i + j$ equals $k$. Next, we will see what happens when a problem pairs indices by their *difference* $i - j = k$ instead—and how a one-line transformation brings it straight back into FFT territory.

<!-- PAGE 13 -->

### The Index-Difference Signature ($i - j = k$): Reversal and String Matching

Sometimes a problem pairs elements not by the *sum* of their indices, but by their *difference*:

$$R[k] = \sum_{i - j = k} A[i] \cdot B[j]$$

where $A$ has length $n$ (indices $0 \le i < n$) and $B$ has length $m$ (indices $0 \le j < m$). This operation is called **cross-correlation**.

Substitute $i = k + j$ to see what $R[k]$ looks like in code:

$$R[k] = \sum_{j = 0}^{m - 1} A[k + j] \cdot B[j]$$

(treating out-of-bounds entries of $A$ as $0$). For every shift $k \in [0, n - m]$, $R[k]$ is simply the **sliding-window dot product** of $B$ placed on top of the slice $A[k \dots k + m - 1]$.

At first glance, FFT does not apply directly: multiplying $A(x)$ and $B(x)$ adds exponents ($i + j$), whereas here we need to subtract them ($i - j$). One simple move fixes the sign.

#### The Reversal Trick

Define the reversed array $B^R$ of length $m$ by flipping $B$ end-to-end:

$$B^R[j'] = B[m - 1 - j'] \qquad (0 \le j' < m)$$

Now change the summation index from $j$ to $j' = m - 1 - j$, so that $j = m - 1 - j'$. Look at what happens to the difference constraint $i - j = k$:

$$i - (m - 1 - j') = k \iff i + j' = k + m - 1$$

The minus sign flips to a plus sign, shifted by the constant $m - 1$. Plugging this substitution back into $R[k]$ turns the cross-correlation directly into a standard convolution:

$$R[k] = \sum_{i - j = k} A[i] \cdot B[j] = \sum_{i + j' = k + m - 1} A[i] \cdot B^R[j'] = (A * B^R)[k + m - 1]$$

Check the index boundaries to make sure nothing falls off the edges:

- As $i$ runs over $[0, n - 1]$ and $j'$ runs over $[0, m - 1]$, their sum $i + j'$ spans $[0, n + m - 2]$.
- That covers every possible shift $k$ from $-(m - 1)$ (stored at index $0$) up to $n - 1$ (stored at index $n + m - 2$).
- In particular, the full sliding-window alignments $0 \le k \le n - m$ live at indices $m - 1, m, \dots, n - 1$ of $A * B^R$.

That single identity unlocks every sliding-window dot product in $O((n + m) \log(n + m))$ time:

- **Numeric template matching:** Reverse the template $B$, convolve with $A$, and read off indices $[m - 1, n - 1]$.
- **Cyclic shifts:** Concatenate $A$ with itself to form $A + A$, then cross-correlate with $B$ to score every rotation of $A$ against $B$ at once.
- **Hamming distance over a small alphabet $\Sigma$:** For each character $c \in \Sigma$, form binary indicator arrays $A_c[i] = [T[i] = c]$ and $B_c[j] = [P[j] = c]$. Summing $(A_c * B_c^R)[k + m - 1]$ over all $c \in \Sigma$ counts exact character matches at every alignment $k$ in $O(|\Sigma| n \log n)$ time.

#### Wildcard String Matching in $O(n \log n)$

Now consider a harder problem where classic string algorithms break down. You are given a text $T$ of length $n$ and a pattern $P$ of length $m \le n$. The pattern may contain wildcard characters `'?'` that match *any* character, and the alphabet may be large (say, $26$ letters or $10^5$ distinct integer symbols).

KMP and the Z-function fail here because `'?'` breaks transitivity of equality: `'a'` matches `'?'` and `'?'` matches `'b'`, yet `'a'` does not match `'b'`. Running indicator convolutions per character also fails when $|\Sigma|$ is large.

Instead, turn equality into algebra. Map each regular character to a **positive** integer ($1, 2, 3, \dots$) and map the wildcard `'?'` to $0$. For each starting index $i \in [0, n - m]$, define the weighted squared-error mismatch score:

$$M[i] = \sum_{j = 0}^{m - 1} \bigl(T[i + j] - P[j]\bigr)^2 \cdot P[j]$$

Why does $M[i]$ detect matches with zero false positives?

- Because every character code is non-negative, both $(T[i + j] - P[j])^2 \ge 0$ and $P[j] \ge 0$.
- Therefore, every term in the sum is non-negative—no positive error at one position can ever cancel out a negative error at another.
- A sum of non-negative numbers equals $0$ if and only if **every single term** equals $0$.
- Term $j$ equals $0$ if and only if either $P[j] = 0$ (a wildcard in $P$) or $T[i + j] = P[j]$ (an exact character match).

Thus $M[i] = 0$ if and only if $P$ matches $T[i \dots i + m - 1]$.

Now expand the square and distribute $P[j]$:

$$\begin{aligned}
M[i] &= \sum_{j = 0}^{m - 1} \Bigl(T[i + j]^2 - 2\,T[i + j]\,P[j] + P[j]^2\Bigr) P[j] \\
&= \underbrace{\sum_{j = 0}^{m - 1} T[i + j]^2 \cdot P[j]}_{\text{cross-correlation } 1} - 2\underbrace{\sum_{j = 0}^{m - 1} T[i + j] \cdot P[j]^2}_{\text{cross-correlation } 2} + \underbrace{\sum_{j = 0}^{m - 1} 1 \cdot P[j]^3}_{\text{constant } C_P}
\end{aligned}$$

Every term has separated $i + j$ from $j$!

- Let $T^2$ be the elementwise square of $T$, and let $P^2$ be the elementwise square of $P$.
- The first sum is the cross-correlation of $T^2$ with $P$, equal to $(T^2 * P^R)[i + m - 1]$.
- The second sum is the cross-correlation of $T$ with $P^2$, equal to $(T * (P^2)^R)[i + m - 1]$.
- The third sum, $C_P = \sum_{j=0}^{m-1} P[j]^3$, does not even depend on $i$—you compute it once in $O(m)$ time instead of running a third convolution.

**What if the text $T$ can also contain wildcards?** Just multiply each summand by $T[i + j]$ as well (with `'?'` in $T$ also mapped to $0$):

$$\sum_{j = 0}^{m - 1} \bigl(T[i + j] - P[j]\bigr)^2 \cdot T[i + j] \cdot P[j] = \sum_{j=0}^{m-1} T[i+j]^3 P[j] - 2\sum_{j=0}^{m-1} T[i+j]^2 P[j]^2 + \sum_{j=0}^{m-1} T[i+j] P[j]^3$$

Now the third term genuinely depends on $i$, so the entire problem reduces to **three** cross-correlations—still $O(n \log n)$ and completely independent of alphabet size.

Two practical notes before we trace an example:

1. **Share the inverse transform:** Because the DFT is linear, you do not need a separate inverse FFT/NTT for each convolution. Transform the input arrays forward, combine their point-value spectra as $\widehat{U}[t] - 2\widehat{V}[t]$ (or $+ \widehat{W}[t]$ for three convolutions), and run **one** inverse transform at the end.
2. **Watch overflow and modular collisions:** If character codes go up to $\sigma$, $M[i]$ can reach $O(m \sigma^3)$ (or $O(m \sigma^4)$ with wildcards in $T$). With floating-point FFT, keep this well below $2^{53}$. With NTT modulo $p$, an exact non-zero mismatch score could theoretically be a multiple of $p$ if $M[i] \ge p$; for huge alphabets, assigning random non-zero codes in $[1, p - 1]$ (or checking two primes) eliminates false zeros with overwhelming probability.

#### Concrete Walkthrough: Matching `"a?b"` in `"caabb"`

Let us match pattern $P = \text{"a?b"}$ ($m = 3$) inside text $T = \text{"caabb"}$ ($n = 5$).

Map `'?'` $\to 0$, `'a'` $\to 1$, `'b'` $\to 2$, `'c'` $\to 3$:

$$T = [3, 1, 1, 2, 2], \qquad P = [1, 0, 2]$$

Reverse $P$ and build the derived arrays:

- $T^2 = [9, 1, 1, 4, 4]$
- $P^R = [2, 0, 1]$
- $P^2 = [1, 0, 4] \implies (P^2)^R = [4, 0, 1]$
- $C_P = 1^3 + 0^3 + 2^3 = 9$

There are $n - m + 1 = 3$ valid starting positions: $i \in \{0, 1, 2\}$. Because $m - 1 = 2$, alignment $i$ sits at index $i + 2$ in each length-$7$ convolution.

**Convolution 1:** $U = T^2 * P^R = [9, 1, 1, 4, 4] * [2, 0, 1]$.

Computing the three alignment indices $2, 3, 4$ (and filling in the edge entries for completeness):

- $U[2] = T^2[0]P^R[2] + T^2[1]P^R[1] + T^2[2]P^R[0] = 9(1) + 1(0) + 1(2) = 11$
- $U[3] = T^2[1]P^R[2] + T^2[2]P^R[1] + T^2[3]P^R[0] = 1(1) + 1(0) + 4(2) = 9$
- $U[4] = T^2[2]P^R[2] + T^2[3]P^R[1] + T^2[4]P^R[0] = 1(1) + 4(0) + 4(2) = 9$

Full vector: $U = [18, 2, \mathbf{11}, \mathbf{9}, \mathbf{9}, 4, 4]$.

**Convolution 2:** $V = T * (P^2)^R = [3, 1, 1, 2, 2] * [4, 0, 1]$.

Computing indices $2, 3, 4$:

- $V[2] = T[0](P^2)^R[2] + T[1](P^2)^R[1] + T[2](P^2)^R[0] = 3(1) + 1(0) + 1(4) = 7$
- $V[3] = T[1](P^2)^R[2] + T[2](P^2)^R[1] + T[3](P^2)^R[0] = 1(1) + 1(0) + 2(4) = 9$
- $V[4] = T[2](P^2)^R[2] + T[3](P^2)^R[1] + T[4](P^2)^R[0] = 1(1) + 2(0) + 2(4) = 9$

Full vector: $V = [12, 4, \mathbf{7}, \mathbf{9}, \mathbf{9}, 2, 2]$.

**Assemble $M[i] = U[i + 2] - 2V[i + 2] + C_P$:**

| Start $i$ | Window $T[i..i+3)$ | $U[i+2]$ | $V[i+2]$ | $M[i] = U[i+2] - 2V[i+2] + 9$ | Match? |
| :---: | :---: | :---: | :---: | :---: | :---: |
| $0$ | `"caa"` | $11$ | $7$ | $11 - 14 + 9 = 6$ | No |
| $1$ | `"aab"` | $9$ | $9$ | $9 - 18 + 9 = 0$ | **Yes** |
| $2$ | `"abb"` | $9$ | $9$ | $9 - 18 + 9 = 0$ | **Yes** |

Verify $i = 0$ directly from the definition: $(3 - 1)^2(1) + (1 - 0)^2(0) + (1 - 2)^2(2) = 4 + 0 + 2 = 6$. At $i = 1$, the score drops to exactly $0$, matching `"aab"` (with `'?'` matching `'a'`), and it stays $0$ at $i = 2$, matching `"abb"` (with `'?'` matching `'b'`).

#### Wildcard Matching in Rust

Assuming `multiply` is our NTT convolution modulo `MOD = 998_244_353` from earlier, the entire wildcard matcher takes about 20 lines:

```rust
const MOD: u64 = 998_244_353;

/// Returns all starting indices i where `pat` matches `text[i..i + pat.len()]`.
/// Wildcards in `pat` must be encoded as 0; regular characters as positive integers.
fn wildcard_matches(text: &[u64], pat: &[u64]) -> Vec<usize> {
    let (n, m) = (text.len(), pat.len());
    if m == 0 || m > n {
        return Vec::new();
    }

    let t1: Vec<u64> = text.iter().map(|&x| x % MOD).collect();
    let t2: Vec<u64> = t1.iter().map(|&x| (x * x) % MOD).collect();

    let p1_rev: Vec<u64> = pat.iter().rev().map(|&x| x % MOD).collect();
    let p2_rev: Vec<u64> = p1_rev.iter().map(|&x| (x * x) % MOD).collect();
    let cp: u64 = p1_rev
        .iter()
        .fold(0, |acc, &x| (acc + (x * x % MOD) * x % MOD) % MOD);

    let u = multiply(&t2, &p1_rev);
    let v = multiply(&t1, &p2_rev);

    (0..=n - m)
        .filter(|&i| {
            let idx = i + m - 1;
            let score = (u[idx] + cp + 2 * MOD - (2 * v[idx]) % MOD) % MOD;
            score == 0
        })
        .collect()
}
```

So far, in both index-sum and index-difference problems, both input arrays were completely known before we invoked FFT. In the final section, we tackle the hardest pattern: recurrences where an array must be convolved with *itself* while its entries are still being computed.

<!-- PAGE 14 -->

### Self-Referencing Convolutions: Divide-and-Conquer FFT

Consider the following recurrence, where $f(0)$ and the transition array $g[1 \dots N]$ are given:

$$f(n) = \sum_{k = 1}^{n} f(n - k) \cdot g(k) \qquad (1 \le n \le N)$$

(Take $g(0) = 0$ by convention.) This shape shows up everywhere in combinatorics and dynamic programming: counting rooted trees, labeled connected graphs, ways to tile a strip, or DP states where the last transition has size $k$ and weight $g(k)$.

The right-hand side is unmistakably a convolution: $(n - k) + k = n$. Yet you cannot run a single FFT to compute $f[0 \dots N]$, because the inputs are not ready ahead of time. To compute $f(n)$, you need $f(n - 1)$, which needs $f(n - 2)$, and so on. The array $f$ depends on itself in an **online** chain.

Writing out the sum by setting $i = n - k$ and $j = n$ exposes the exact dependency graph:

$$f(j) = \sum_{i = 0}^{j - 1} f(i) \cdot g(j - i)$$

Every ordered pair $(i, j)$ with $0 \le i < j \le N$ contributes a single term $f(i) \cdot g(j - i)$ to $f(j)$. Computing these directly takes $O(N^2)$ time. **Divide-and-conquer FFT**—often called **CDQ divide-and-conquer** in competitive programming—batches those dependencies so that all $N$ terms are computed in $O(N \log^2 N)$ time.

*(Note: For this exact linear recurrence, writing $F(x) = f(0) + F(x)G(x)$ gives $F(x) = \frac{f(0)}{1 - G(x)}$, which can be solved in $O(N \log N)$ via Newton's method for polynomial inversion. CDQ is a log factor slower, but it takes ten lines of code on top of plain FFT/NTT, has a tiny constant factor, and works even when each $f(i)$ undergoes an arbitrary nonlinear transformation before contributing—such as $f(j) = \sum f(i)^2 g(j - i)$ or dividing $f(i)$ by $i$ upon finalization.)*

#### The Recursive Pattern: Left, Push, Right

Keep a mutable array `f[0..=N]`, initialized with `f[0]` set to the base case and `f[1..=N]` set to `0`. We write a recursive procedure `solve(l, r)` governed by one strict invariant:

- **Precondition:** Before `solve(l, r)` runs, every index $i < l$ is already finalized, and its contribution $f(i) \cdot g(j - i)$ has already been added into `f[j]` for every $j \in [l, r]$.
- **Postcondition:** When `solve(l, r)` returns, every `f[j]` for $j \in [l, r]$ holds its exact, final value.

Now trace how `solve(l, r)` maintains this invariant:

1. **Base case ($l = r$):** By the precondition, every $i < l$ has already pushed its contribution into `f[l]`. Because $f(l)$ depends only on indices strictly smaller than $l$, `f[l]` is already final! (If a recurrence has an extra base term or post-processing step—like adding $c(l)$ or multiplying by $l^{-1}$—you apply it right here.) Return.
2. **Split ($l < r$):** Let $\text{mid} = \lfloor (l + r) / 2 \rfloor$. This partitions $[l, r]$ into a left half $[l, \text{mid}]$ and a right half $[\text{mid} + 1, r]$. Every internal dependency $(i, j)$ with $l \le i < j \le r$ falls into exactly one of three buckets:
   - **Left-to-left:** $i, j \in [l, \text{mid}]$.
   - **Left-to-right (cross-terms):** $i \in [l, \text{mid}]$ and $j \in [\text{mid} + 1, r]$.
   - **Right-to-right:** $i, j \in [\text{mid} + 1, r]$.
3. **Solve the left half:** Call `solve(l, mid)`. The precondition for $[l, \text{mid}]$ holds immediately because it held for $[l, r]$. When this call returns, every entry in the slice `f[l..=mid]` is finalized.
4. **Push left onto right with one FFT:** Now that `f[l..=mid]` is completely known, all left-to-right cross-terms are an **offline** convolution! For any $i \in [l, \text{mid}]$ and $j \in [\text{mid} + 1, r]$, the gap $k = j - i$ satisfies:

   $$1 \le k \le r - l$$

   Form two slices:
   - $A[p] = f[l + p]$ for $0 \le p \le \text{mid} - l$ (the finalized slice `f[l..=mid]`, length $\text{mid} - l + 1$).
   - $B[q] = g[q + 1]$ for $0 \le q \le r - l - 1$ (the transition slice `g[1..=r-l]`, length $r - l$).

   Compute $C = A * B$ with a single FFT/NTT. Look at entry $C[t]$:

   $$C[t] = \sum_{p + q = t} A[p] \cdot B[q] = \sum_{p + q = t} f[l + p] \cdot g[q + 1]$$

   Substitute $i = l + p$ and $k = q + 1$. Then the target index is:

   $$j = i + k = (l + p) + (q + 1) = l + 1 + t \iff t = j - l - 1$$

   Check the bounds carefully for any $j \in [\text{mid} + 1, r]$ and any $p \in [0, \text{mid} - l]$:
   - The required $q = (j - l - 1) - p$ is at least $(\text{mid} + 1 - l - 1) - (\text{mid} - l) = 0$.
   - The required $q$ is at most $(r - l - 1) - 0 = r - l - 1$.

   Every $p$ in $A$ pairs with a valid $q$ in $B$, with zero missing terms and zero stray terms. Thus:

   $$C[j - l - 1] = \sum_{i = l}^{\text{mid}} f[i] \cdot g[j - i]$$

   Add $C[j - l - 1]$ into `f[j]` for every $j \in [\text{mid} + 1, r]$.
5. **Solve the right half:** Every $i < l$ contributed to $[\text{mid} + 1, r]$ before `solve(l, r)` began, and every $i \in [l, \text{mid}]$ just contributed in Step 4. The precondition now holds for $[\text{mid} + 1, r]$. Call `solve(mid + 1, r)`.

Notice the traversal order: **left, then middle (convolution), then right**—an in-order walk of the recursion tree. Because every index $i$ is finalized before any call to its right begins, every cross-convolution always reads final values.

#### Why the Runtime Is $O(N \log^2 N)$

Let $m = r - l + 1$ be the length of the interval $[l, r]$. Step 4 convolves an array of length $\lceil m / 2 \rceil$ with an array of length $m - 1$, costing $O(m \log m)$.

That yields the recurrence:

$$T(m) = 2\,T(m / 2) + O(m \log m)$$

At recursion depth $d$ ($0 \le d < \log_2 N$), there are $2^d$ disjoint intervals of size roughly $N / 2^d$. Summing the convolution cost across depth $d$ gives:

$$2^d \cdot O\!\left(\frac{N}{2^d} \log \frac{N}{2^d}\right) = O\!\left(N \log \frac{N}{2^d}\right) = O(N \log N)$$

Summing over all $\log_2 N$ levels gives:

$$T(N) = O\!\left(\sum_{d = 0}^{\log_2 N - 1} N (\log_2 N - d)\right) = O(N \log^2 N)$$

Even better, the sum $\sum_{d=0}^{\log_2 N - 1} (\log_2 N - d) \approx \frac{1}{2} \log_2^2 N$, so the constant factor is naturally half of a naive $N \log^2 N$.

#### Concrete Walkthrough: $n \in [0, 3]$ with $f(0) = 1$ and $g = [0, 1, 2, 1]$

First, check the exact values directly from the recurrence $f(n) = \sum_{k=1}^{n} f(n - k) g(k)$:

- $f(0) = 1$
- $f(1) = f(0)g(1) = 1 \cdot 1 = 1$
- $f(2) = f(1)g(1) + f(0)g(2) = 1(1) + 1(2) = 3$
- $f(3) = f(2)g(1) + f(1)g(2) + f(0)g(3) = 3(1) + 1(2) + 1(1) = 6$

Now trace `solve(0, 3)` starting from `f = [1, 0, 0, 0]`. At the top level, $l = 0$, $r = 3$, and $\text{mid} = 1$, splitting $[0, 3]$ into $[0, 1]$ and $[2, 3]$.

**Step 1 — Recurse on the left half `solve(0, 1)`** ($\text{mid} = 0$):

- `solve(0, 0)` hits the base case; $f[0] = 1$ is final.
- Push $[0, 0] \to [1, 1]$: convolve $A = f[0..=0] = [1]$ with $B = g[1..=1] = [1]$ to get $C = [1]$. For $j = 1$, index $t = 1 - 0 - 1 = 0$, so `f[1] += C[0] = 1`.
- `solve(1, 1)` hits the base case; $f[1] = 1$ is final.

The left half returns with finalized slice `f[0..=1] = [1, 1]`, and `f = [1, 1, 0, 0]`.

**Step 2 — Top-level cross-convolution $[0, 1] \to [2, 3]$:**

Form the two slices for $l = 0$, $\text{mid} = 1$, $r = 3$:

$$A = f[0..=1] = [1, 1], \qquad B = g[1..=3] = [1, 2, 1]$$

Multiply $A(x) = 1 + x$ by $B(x) = 1 + 2x + x^2$:

$$C(x) = (1 + x)(1 + 2x + x^2) = 1 + 3x + 3x^2 + x^3 \implies C = [1, 3, 3, 1]$$

Push the relevant indices $t = j - l - 1 = j - 1$ into the right half $j \in [2, 3]$:

| Target $j$ | Index $t = j - 1$ | Expansion of $C[t]$ | Value added to `f[j]` |
| :---: | :---: | :---: | :---: |
| $2$ | $1$ | $A[0]B[1] + A[1]B[0] = f[0]g[2] + f[1]g[1] = 1(2) + 1(1)$ | $3$ |
| $3$ | $2$ | $A[0]B[2] + A[1]B[1] = f[0]g[3] + f[1]g[2] = 1(1) + 1(2)$ | $3$ |

(Entries $C[0] = 1$ and $C[3] = 1$ correspond to $j = 1$ and $j = 4$, outside $[2, 3]$, so we discard them.)

After Step 2, the array is `f = [1, 1, 3, 3]`. Look at what is settled and what remains:

- `f[2] = 3` already holds all contributions from $i \in \{0, 1\}$—it is completely ready.
- `f[3] = 3` holds the contributions from $i = 0$ and $i = 1$, and is missing only the internal right-half edge $2 \to 3$.

**Step 3 — Recurse on the right half `solve(2, 3)`** ($\text{mid} = 2$):

- `solve(2, 2)` hits the base case; $f[2] = 3$ is now final.
- Push $[2, 2] \to [3, 3]$: convolve $A = f[2..=2] = [3]$ with $B = g[1..=1] = [1]$ to get $C = [3]$. For $j = 3$, index $t = 3 - 2 - 1 = 0$, so `f[3] += C[0] = 3`, raising `f[3]` from $3$ to $6$.
- `solve(3, 3)` hits the base case; $f[3] = 6$ is final.

`solve(0, 3)` returns `f = [1, 1, 3, 6]`, matching every term exactly.

#### CDQ FFT in Rust

Using the exact NTT `multiply` modulo `MOD = 998_244_353`, the entire online convolution solver is concise and clean:

```rust
const MOD: u64 = 998_244_353;

/// Computes f[0..=n] where f[0] = f0 and f[k] = sum_{j=1..=k} f[k - j] * g[j] (mod MOD).
/// Expects g.len() == n + 1 (g[0] is ignored).
fn cdq_fft(f0: u64, g: &[u64]) -> Vec<u64> {
    let n = g.len();
    if n == 0 {
        return Vec::new();
    }
    let mut f = vec![0u64; n];
    f[0] = f0 % MOD;
    solve(0, n - 1, &mut f, g);
    f
}

fn solve(l: usize, r: usize, f: &mut [u64], g: &[u64]) {
    if l == r {
        return;
    }
    // Practical speedup: skip NTT overhead on tiny intervals.
    if r - l <= 64 {
        for j in (l + 1)..=r {
            let mut acc = f[j] as u128;
            for i in l..j {
                acc += (f[i] as u128) * (g[j - i] as u128);
            }
            f[j] = (acc % MOD as u128) as u64;
        }
        return;
    }

    let mid = l + (r - l) / 2;
    solve(l, mid, f, g);

    let a = &f[l..=mid];
    let b = &g[1..=r - l];
    let c = multiply(a, b);

    for j in (mid + 1)..=r {
        f[j] = (f[j] + c[j - l - 1]) % MOD;
    }

    solve(mid + 1, r, f, g);
}
```

Notice two practical touches in `solve`:

- **Small-interval cutoff:** For $r - l \le 64$, a tight quadratic loop runs in a few microseconds with zero allocations and outperforms NTT, cutting real-world runtime roughly in half.
- **Self-convolution variant:** What if $g$ is not fixed, and instead $f$ convolves with *itself*, as in the Catalan recurrence $f(n) = \sum_{k=1}^{n-1} f(k) f(n - k)$? The exact same CDQ skeleton works: when pushing $[l, \text{mid}]$ onto $[\text{mid} + 1, r]$, convolve `f[l..=mid]` with `f[0..=r-l]` (doubling cross-pairs when $l > 0$ so both $(i, k)$ and $(k, i)$ are counted without double-counting when $l = 0$).

#### The Complete Pattern-Recognition Checklist

Every time a problem hands you an $O(N^2)$ nested loop over pairs of indices, scan for one of these three signatures:

1. **Index sum ($i + j = k$):** Direct convolution $A * B$. If you have many small polynomials to multiply together, merge the smallest degrees first via a min-heap or divide-and-conquer tree in $O(N \log^2 N)$.
2. **Index difference ($i - j = k$):** Cross-correlation. Reverse $B$ to turn subtraction into addition, convolve $A * B^R$, and shift indices by $m - 1$.
3. **Online self-reference ($f(j) = \sum_{i < j} f(i) g(j - i)$):** CDQ divide-and-conquer—solve left, convolve left into right, solve right—for an $O(N \log^2 N)$ solution.

From the geometry of $n$-th roots of unity on the unit circle, through the algebraic symmetry of the Vandermonde inverse and bit-reversed in-place butterflies, to exact arithmetic in $\mathbb{Z}_p$ and these three convolution blueprints, the black box is open.
