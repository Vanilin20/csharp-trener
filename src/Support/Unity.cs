// Спрощений UnityEngine: рівно стільки, щоб перевіряти скрипти без рушія.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Reflection;

namespace UnityEngine
{
    public struct Vector2 : IEquatable<Vector2>
    {
        public float x, y;
        public Vector2(float x, float y) { this.x = x; this.y = y; }
        public static Vector2 zero => new Vector2(0, 0); public static Vector2 one => new Vector2(1, 1);
        public static Vector2 up => new Vector2(0, 1); public static Vector2 down => new Vector2(0, -1);
        public static Vector2 left => new Vector2(-1, 0); public static Vector2 right => new Vector2(1, 0);
        public float sqrMagnitude => x * x + y * y; public float magnitude => MathF.Sqrt(sqrMagnitude);
        public Vector2 normalized { get { float m = magnitude; return m > 1e-5f ? this / m : zero; } }
        public void Normalize() { this = normalized; }
        public static float Distance(Vector2 a, Vector2 b) => (a - b).magnitude;
        public static float Dot(Vector2 a, Vector2 b) => a.x * b.x + a.y * b.y;
        public static Vector2 Lerp(Vector2 a, Vector2 b, float t) => a + (b - a) * Mathf.Clamp01(t);
        public static Vector2 MoveTowards(Vector2 a, Vector2 b, float d) { var v = b - a; float m = v.magnitude; return m <= d || m == 0 ? b : a + v / m * d; }
        public static Vector2 operator +(Vector2 a, Vector2 b) => new Vector2(a.x + b.x, a.y + b.y);
        public static Vector2 operator -(Vector2 a, Vector2 b) => new Vector2(a.x - b.x, a.y - b.y);
        public static Vector2 operator -(Vector2 a) => new Vector2(-a.x, -a.y);
        public static Vector2 operator *(Vector2 a, float d) => new Vector2(a.x * d, a.y * d);
        public static Vector2 operator *(float d, Vector2 a) => a * d;
        public static Vector2 operator /(Vector2 a, float d) => new Vector2(a.x / d, a.y / d);
        public static bool operator ==(Vector2 a, Vector2 b) => (a - b).sqrMagnitude < 1e-10f;
        public static bool operator !=(Vector2 a, Vector2 b) => !(a == b);
        public static implicit operator Vector3(Vector2 v) => new Vector3(v.x, v.y, 0);
        public static implicit operator Vector2(Vector3 v) => new Vector2(v.x, v.y);
        public bool Equals(Vector2 o) => x == o.x && y == o.y;
        public override bool Equals(object o) => o is Vector2 v && Equals(v);
        public override int GetHashCode() => HashCode.Combine(x, y);
        public override string ToString() => string.Format(CultureInfo.InvariantCulture, "({0:F2}, {1:F2})", Mathf.Z(x), Mathf.Z(y));
    }

    public struct Vector3 : IEquatable<Vector3>
    {
        public float x, y, z;
        public Vector3(float x, float y, float z) { this.x = x; this.y = y; this.z = z; }
        public Vector3(float x, float y) { this.x = x; this.y = y; z = 0; }
        public static Vector3 zero => new Vector3(0, 0, 0); public static Vector3 one => new Vector3(1, 1, 1);
        public static Vector3 up => new Vector3(0, 1, 0); public static Vector3 down => new Vector3(0, -1, 0);
        public static Vector3 left => new Vector3(-1, 0, 0); public static Vector3 right => new Vector3(1, 0, 0);
        public static Vector3 forward => new Vector3(0, 0, 1); public static Vector3 back => new Vector3(0, 0, -1);
        public float sqrMagnitude => x * x + y * y + z * z; public float magnitude => MathF.Sqrt(sqrMagnitude);
        public Vector3 normalized { get { float m = magnitude; return m > 1e-5f ? this / m : zero; } }
        public void Normalize() { this = normalized; }
        public static Vector3 Normalize(Vector3 v) => v.normalized;
        public static float Distance(Vector3 a, Vector3 b) => (a - b).magnitude;
        public static float Dot(Vector3 a, Vector3 b) => a.x * b.x + a.y * b.y + a.z * b.z;
        public static Vector3 Cross(Vector3 a, Vector3 b) => new Vector3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
        public static float Angle(Vector3 a, Vector3 b) { float d = MathF.Sqrt(a.sqrMagnitude * b.sqrMagnitude); return d < 1e-15f ? 0 : MathF.Acos(Mathf.Clamp(Dot(a, b) / d, -1, 1)) * Mathf.Rad2Deg; }
        public static Vector3 Lerp(Vector3 a, Vector3 b, float t) => a + (b - a) * Mathf.Clamp01(t);
        public static Vector3 ClampMagnitude(Vector3 v, float m) => v.magnitude > m ? v.normalized * m : v;
        public static Vector3 MoveTowards(Vector3 a, Vector3 b, float d) { var v = b - a; float m = v.magnitude; return m <= d || m == 0 ? b : a + v / m * d; }
        public static Vector3 operator +(Vector3 a, Vector3 b) => new Vector3(a.x + b.x, a.y + b.y, a.z + b.z);
        public static Vector3 operator -(Vector3 a, Vector3 b) => new Vector3(a.x - b.x, a.y - b.y, a.z - b.z);
        public static Vector3 operator -(Vector3 a) => new Vector3(-a.x, -a.y, -a.z);
        public static Vector3 operator *(Vector3 a, float d) => new Vector3(a.x * d, a.y * d, a.z * d);
        public static Vector3 operator *(float d, Vector3 a) => a * d;
        public static Vector3 operator /(Vector3 a, float d) => new Vector3(a.x / d, a.y / d, a.z / d);
        public static bool operator ==(Vector3 a, Vector3 b) => (a - b).sqrMagnitude < 1e-10f;
        public static bool operator !=(Vector3 a, Vector3 b) => !(a == b);
        public bool Equals(Vector3 o) => x == o.x && y == o.y && z == o.z;
        public override bool Equals(object o) => o is Vector3 v && Equals(v);
        public override int GetHashCode() => HashCode.Combine(x, y, z);
        public override string ToString() => string.Format(CultureInfo.InvariantCulture, "({0:F2}, {1:F2}, {2:F2})", Mathf.Z(x), Mathf.Z(y), Mathf.Z(z));
    }

    public struct Quaternion
    {
        public float x, y, z, w;
        public Quaternion(float x, float y, float z, float w) { this.x = x; this.y = y; this.z = z; this.w = w; }
        public static Quaternion identity => new Quaternion(0, 0, 0, 1);
        public static Quaternion AngleAxis(float deg, Vector3 axis) { axis = axis.normalized; float h = deg * Mathf.Deg2Rad / 2, s = MathF.Sin(h); return new Quaternion(axis.x * s, axis.y * s, axis.z * s, MathF.Cos(h)); }
        public static Quaternion Euler(float x, float y, float z) => AngleAxis(y, Vector3.up) * AngleAxis(x, Vector3.right) * AngleAxis(z, Vector3.forward);
        public static Quaternion Euler(Vector3 e) => Euler(e.x, e.y, e.z);
        public static Quaternion LookRotation(Vector3 f)
        {
            f = f.normalized; float yaw = MathF.Atan2(f.x, f.z) * Mathf.Rad2Deg, pitch = -MathF.Asin(Mathf.Clamp(f.y, -1, 1)) * Mathf.Rad2Deg;
            return Euler(pitch, yaw, 0);
        }
        public static Quaternion operator *(Quaternion a, Quaternion b) => new Quaternion(
            a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, a.w * b.y + a.y * b.w + a.z * b.x - a.x * b.z,
            a.w * b.z + a.z * b.w + a.x * b.y - a.y * b.x, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z);
        public static Vector3 operator *(Quaternion q, Vector3 v) { var u = new Vector3(q.x, q.y, q.z); var t = Vector3.Cross(u, v) * 2; return v + t * q.w + Vector3.Cross(u, t); }
        public Vector3 eulerAngles
        {
            get
            {
                float sx = Mathf.Clamp(2 * (w * x - y * z), -1, 1);
                float ex = MathF.Asin(sx), ey, ez;
                if (MathF.Abs(sx) > 0.9999f) { ey = MathF.Atan2(-2 * (x * z - w * y), 1 - 2 * (y * y + z * z)); ez = 0; }
                else { ey = MathF.Atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)); ez = MathF.Atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z)); }
                return new Vector3(N(ex), N(ey), N(ez));
            }
        }
        static float N(float r) { float d = r * Mathf.Rad2Deg; if (d < -0.004f) d += 360; return d < 0 || d > 359.996f ? 0 : d; }
        public override string ToString() => string.Format(CultureInfo.InvariantCulture, "({0:F5}, {1:F5}, {2:F5}, {3:F5})", x, y, z, w);
    }

    public struct Color
    {
        public float r, g, b, a;
        public Color(float r, float g, float b, float a = 1) { this.r = r; this.g = g; this.b = b; this.a = a; }
        public static Color red => new Color(1, 0, 0); public static Color green => new Color(0, 1, 0); public static Color blue => new Color(0, 0, 1);
        public static Color white => new Color(1, 1, 1); public static Color black => new Color(0, 0, 0); public static Color yellow => new Color(1, 0.92f, 0.016f);
        public override string ToString() => string.Format(CultureInfo.InvariantCulture, "RGBA({0:F3}, {1:F3}, {2:F3}, {3:F3})", r, g, b, a);
    }

    public static class Mathf
    {
        public const float PI = MathF.PI, Deg2Rad = PI / 180, Rad2Deg = 180 / PI, Infinity = float.PositiveInfinity, Epsilon = float.Epsilon;
        internal static float Z(float v) => MathF.Abs(v) < 0.005f ? 0 : v;
        public static float Abs(float v) => MathF.Abs(v); public static int Abs(int v) => Math.Abs(v);
        public static float Min(float a, float b) => MathF.Min(a, b); public static int Min(int a, int b) => Math.Min(a, b);
        public static float Max(float a, float b) => MathF.Max(a, b); public static int Max(int a, int b) => Math.Max(a, b);
        public static float Clamp(float v, float a, float b) => v < a ? a : v > b ? b : v; public static int Clamp(int v, int a, int b) => v < a ? a : v > b ? b : v;
        public static float Clamp01(float v) => Clamp(v, 0, 1);
        public static float Lerp(float a, float b, float t) => a + (b - a) * Clamp01(t);
        public static float InverseLerp(float a, float b, float v) => a == b ? 0 : Clamp01((v - a) / (b - a));
        public static float MoveTowards(float a, float b, float d) => Abs(b - a) <= d ? b : a + Sign(b - a) * d;
        public static float Sign(float v) => v >= 0 ? 1 : -1;
        public static float Sqrt(float v) => MathF.Sqrt(v); public static float Pow(float a, float b) => MathF.Pow(a, b);
        public static float Sin(float v) => MathF.Sin(v); public static float Cos(float v) => MathF.Cos(v); public static float Atan2(float y, float x) => MathF.Atan2(y, x);
        public static float Floor(float v) => MathF.Floor(v); public static float Ceil(float v) => MathF.Ceiling(v); public static float Round(float v) => MathF.Round(v);
        public static int FloorToInt(float v) => (int)MathF.Floor(v); public static int CeilToInt(float v) => (int)MathF.Ceiling(v); public static int RoundToInt(float v) => (int)MathF.Round(v);
        public static float Repeat(float t, float l) => Clamp(t - Floor(t / l) * l, 0, l);
        public static float PingPong(float t, float l) { t = Repeat(t, l * 2); return l - Abs(t - l); }
        public static bool Approximately(float a, float b) => Abs(a - b) < 1e-5f;
    }

    public static class Time
    {
        public static float deltaTime { get; internal set; } public static float time { get; internal set; }
        public static float unscaledDeltaTime { get; internal set; } public static float unscaledTime { get; internal set; }
        public static float fixedDeltaTime { get; set; } = 0.02f; public static float timeScale { get; set; } = 1; public static int frameCount { get; internal set; }
    }

    public static class Random
    {
        static System.Random r = new System.Random(1);
        public static void InitState(int seed) => r = new System.Random(seed);
        public static int Range(int a, int b) => a >= b ? a : r.Next(a, b);
        public static float Range(float a, float b) => a + (b - a) * (float)r.NextDouble();
        public static float value => (float)r.NextDouble();
    }

    public static class Debug
    {
        public static void Log(object m) => Console.WriteLine(m ?? "Null");
        public static void LogWarning(object m) => Console.WriteLine("[!] " + m);
        public static void LogError(object m) => Console.WriteLine("[помилка] " + m);
    }

    public enum KeyCode { None, Backspace = 8, Tab = 9, Return = 13, Escape = 27, Space = 32, Alpha0 = 48, Alpha1, Alpha2, Alpha3, Alpha4, Alpha5, Alpha6, Alpha7, Alpha8, Alpha9, A = 97, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, X, Y, Z, UpArrow = 273, DownArrow, RightArrow, LeftArrow, LeftShift = 304, LeftControl = 306, Mouse0 = 323, Mouse1 }

    public static class Input
    {
        internal static HashSet<KeyCode> held = new HashSet<KeyCode>(), down = new HashSet<KeyCode>(), up = new HashSet<KeyCode>();
        public static bool GetKey(KeyCode k) => held.Contains(k);
        public static bool GetKeyDown(KeyCode k) => down.Contains(k);
        public static bool GetKeyUp(KeyCode k) => up.Contains(k);
        public static bool GetMouseButton(int b) => GetKey(KeyCode.Mouse0 + b);
        public static bool GetMouseButtonDown(int b) => GetKeyDown(KeyCode.Mouse0 + b);
        public static bool GetButtonDown(string n) => n == "Jump" ? GetKeyDown(KeyCode.Space) : n == "Fire1" && GetKeyDown(KeyCode.Mouse0);
        public static float GetAxisRaw(string n)
        {
            bool Any(KeyCode a, KeyCode b) => GetKey(a) || GetKey(b);
            if (n == "Horizontal") return (Any(KeyCode.D, KeyCode.RightArrow) ? 1 : 0) - (Any(KeyCode.A, KeyCode.LeftArrow) ? 1 : 0);
            if (n == "Vertical") return (Any(KeyCode.W, KeyCode.UpArrow) ? 1 : 0) - (Any(KeyCode.S, KeyCode.DownArrow) ? 1 : 0);
            throw new ArgumentException("Input Axis " + n + " is not setup.");
        }
        public static float GetAxis(string n) => GetAxisRaw(n);
    }

    public class SerializeField : Attribute { }
    public class HideInInspector : Attribute { }
    public class HeaderAttribute : Attribute { public HeaderAttribute(string s) { } }
    public class TooltipAttribute : Attribute { public TooltipAttribute(string s) { } }
    public class RangeAttribute : Attribute { public RangeAttribute(float a, float b) { } }
    [AttributeUsage(AttributeTargets.Class, AllowMultiple = true)] public class RequireComponent : Attribute { public RequireComponent(Type t) { } }
    public class CreateAssetMenuAttribute : Attribute { public string fileName { get; set; } public string menuName { get; set; } public int order { get; set; } }

    public class Object
    {
        public virtual string name { get; set; } = "";
        internal bool dead;
        public static bool operator ==(Object a, Object b) { bool na = a is null || a.dead, nb = b is null || b.dead; return na || nb ? na && nb : ReferenceEquals(a, b); }
        public static bool operator !=(Object a, Object b) => !(a == b);
        public static implicit operator bool(Object o) => o != null;
        public override bool Equals(object o) => ReferenceEquals(this, o);
        public override int GetHashCode() => System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(this);
        public override string ToString() => name + " (" + GetType().Name + ")";
        public static void Destroy(Object o, float delay = 0) { if (!(o is null)) Sim.kill.Add((o, Time.time + delay)); }
        public static T Instantiate<T>(T src) where T : Object => (T)Sim.Clone(src, null, null, null);
        public static T Instantiate<T>(T src, Vector3 p, Quaternion r) where T : Object => (T)Sim.Clone(src, p, r, null);
        public static T Instantiate<T>(T src, Transform parent) where T : Object => (T)Sim.Clone(src, null, null, parent);
        public static T Instantiate<T>(T src, Transform parent, bool world) where T : Object { var c = Instantiate(src, world ? null : parent); if (world) (c as GameObject ?? (c as Component)?.gameObject)?.transform.SetParent(parent); return c; }
        public static T Instantiate<T>(T src, Vector3 p, Quaternion r, Transform parent) where T : Object => (T)Sim.Clone(src, p, r, parent);
        public static void DontDestroyOnLoad(Object o) { if ((o as GameObject ?? (o as Component)?.gameObject) is { } g) g.keep = true; }
        public static T FindObjectOfType<T>() where T : class => Sim.Comps().OfType<T>().FirstOrDefault();
        public static T FindFirstObjectByType<T>() where T : class => FindObjectOfType<T>();
        public static T[] FindObjectsOfType<T>() where T : class => Sim.Comps().OfType<T>().ToArray();
    }

    public class ScriptableObject : Object { public static T CreateInstance<T>() where T : ScriptableObject, new() => new T(); }

    public class GameObject : Object
    {
        internal List<Component> comps = new List<Component>(); internal bool keep;
        public string tag { get; set; } = "Untagged";
        public bool activeSelf { get; internal set; } = true;
        public bool activeInHierarchy => activeSelf && (transform.parent == null || transform.parent.gameObject.activeInHierarchy);
        public Transform transform { get; }
        public GameObject() : this("New Game Object") { }
        public GameObject(string n, params Type[] t) { name = n; transform = new Transform { gameObject = this }; comps.Add(transform); Sim.objects.Add(this); foreach (var x in t) Add(x); }
        internal Component Add(Type t)
        {
            foreach (var rc in t.GetCustomAttributesData().Where(a => a.AttributeType == typeof(RequireComponent)))
                if (rc.ConstructorArguments[0].Value is Type need && !comps.Any(need.IsInstanceOfType)) Add(need);
            var c = (Component)Activator.CreateInstance(t); c.gameObject = this; comps.Add(c);
            if (c is MonoBehaviour m && Sim.running && activeInHierarchy) Sim.Wake(m);
            return c;
        }
        public T AddComponent<T>() where T : Component => (T)Add(typeof(T));
        public T GetComponent<T>() => comps.OfType<T>().FirstOrDefault(c => !((Component)(object)c).dead);
        public bool TryGetComponent<T>(out T c) { c = GetComponent<T>(); return c != null; }
        public T GetComponentInChildren<T>() { var c = GetComponent<T>(); if (c != null) return c; foreach (var k in transform.kids) { c = k.gameObject.GetComponentInChildren<T>(); if (c != null) return c; } return default; }
        public void SetActive(bool v) { if (v == activeSelf) return; bool was = activeInHierarchy; activeSelf = v; if (was != activeInHierarchy) Sim.Turn(this, v); }
        public bool CompareTag(string t) => tag == t;
        public static GameObject Find(string n) => Sim.objects.FirstOrDefault(o => !o.dead && o.activeInHierarchy && o.name == n);
        public static GameObject FindWithTag(string t) => Sim.objects.FirstOrDefault(o => !o.dead && o.activeInHierarchy && o.tag == t);
        public static GameObject FindGameObjectWithTag(string t) => FindWithTag(t);
        public static GameObject[] FindGameObjectsWithTag(string t) => Sim.objects.Where(o => !o.dead && o.activeInHierarchy && o.tag == t).ToArray();
    }

    public class Component : Object
    {
        public GameObject gameObject { get; internal set; }
        public Transform transform => gameObject.transform;
        public string tag { get => gameObject.tag; set => gameObject.tag = value; }
        public override string name { get => gameObject is null ? "" : gameObject.name; set => gameObject.name = value; }
        public bool CompareTag(string t) => gameObject.CompareTag(t);
        public T GetComponent<T>() => gameObject.GetComponent<T>();
        public bool TryGetComponent<T>(out T c) => gameObject.TryGetComponent(out c);
        public T GetComponentInChildren<T>() => gameObject.GetComponentInChildren<T>();
    }

    public class Transform : Component, IEnumerable
    {
        internal List<Transform> kids = new List<Transform>();
        Transform par;
        public Vector3 localPosition; public Quaternion localRotation = Quaternion.identity; public Vector3 localScale = Vector3.one;
        public Transform parent { get => par; set => SetParent(value); }
        public void SetParent(Transform p)
        {
            bool was = gameObject.activeInHierarchy; var pos = position; var rot = rotation; par?.kids.Remove(this); par = p; p?.kids.Add(this); position = pos; rotation = rot;
            if (was != gameObject.activeInHierarchy) Sim.Turn(gameObject, !was);
        }
        public void SetParent(Transform p, bool world) { var lp = localPosition; var lr = localRotation; SetParent(p); if (!world) { localPosition = lp; localRotation = lr; } }
        public int childCount => kids.Count; public Transform GetChild(int i) => kids[i];
        public Vector3 position
        {
            get => par is null ? localPosition : par.position + par.rotation * localPosition;
            set => localPosition = par is null ? value : Inv(par.rotation) * (value - par.position);
        }
        public Quaternion rotation { get => par is null ? localRotation : par.rotation * localRotation; set => localRotation = par is null ? value : Inv(par.rotation) * value; }
        static Quaternion Inv(Quaternion q) => new Quaternion(-q.x, -q.y, -q.z, q.w);
        public Vector3 eulerAngles { get => rotation.eulerAngles; set => rotation = Quaternion.Euler(value); }
        public Vector3 forward { get => rotation * Vector3.forward; set => rotation = Quaternion.LookRotation(value); }
        public Vector3 right => rotation * Vector3.right; public Vector3 up => rotation * Vector3.up;
        public void Translate(Vector3 v) => position += rotation * v;
        public void Translate(float x, float y, float z) => Translate(new Vector3(x, y, z));
        public void Translate(Vector3 v, Space s) { if (s == Space.World) position += v; else Translate(v); }
        public void Rotate(Vector3 e) => localRotation = localRotation * Quaternion.Euler(e);
        public void Rotate(float x, float y, float z) => Rotate(new Vector3(x, y, z));
        public void Rotate(Vector3 axis, float deg) => localRotation = localRotation * Quaternion.AngleAxis(deg, axis);
        public void LookAt(Transform t) => LookAt(t.position);
        public void LookAt(Vector3 p) { if (p != position) rotation = Quaternion.LookRotation(p - position); }
        public IEnumerator GetEnumerator() => kids.ToList().GetEnumerator();
    }
    public enum Space { World, Self }

    public class Behaviour : Component
    {
        bool on = true;
        public bool enabled { get => on; set { if (value == on) return; on = value; if (this is MonoBehaviour m && m.awoken && gameObject.activeInHierarchy) Sim.Send(m, value ? "OnEnable" : "OnDisable"); } }
        public bool isActiveAndEnabled => on && gameObject.activeInHierarchy;
    }
    public class YieldInstruction { }
    public class WaitForSeconds : YieldInstruction { internal float s; public WaitForSeconds(float s) { this.s = s; } }
    public class WaitForSecondsRealtime : YieldInstruction { internal float s; public WaitForSecondsRealtime(float s) { this.s = s; } }
    public class WaitForEndOfFrame : YieldInstruction { }
    public class WaitForFixedUpdate : YieldInstruction { }
    public class Coroutine : YieldInstruction { internal IEnumerator e; internal string method; internal MonoBehaviour owner; internal float until, real; internal bool done; internal Coroutine wait; internal Func<bool> cond; /* коли прокинутись: після Update, наприкінці кадру, після FixedUpdate */ internal int phase, frame; }
    public class WaitUntil : YieldInstruction { internal Func<bool> f; public WaitUntil(Func<bool> f) { this.f = f; } }
    public class WaitWhile : YieldInstruction { internal Func<bool> f; public WaitWhile(Func<bool> f) { this.f = f; } }

    public class MonoBehaviour : Behaviour
    {
        internal bool started, awoken;
        public Coroutine StartCoroutine(IEnumerator e) { var c = new Coroutine { e = e, owner = this }; Sim.routines.Add(c); Sim.Advance(c); return c; }
        public void StopCoroutine(Coroutine c) { if (c != null) c.done = true; }
        public void StopCoroutine(IEnumerator e) { foreach (var c in Sim.routines) if (c.e == e) c.done = true; }
        public void StopAllCoroutines() { foreach (var c in Sim.routines) if (ReferenceEquals(c.owner, this)) c.done = true; }
        public void Invoke(string m, float d) => Sim.invokes.Add((this, m, Time.time + d, -1));
        public void InvokeRepeating(string m, float d, float every) => Sim.invokes.Add((this, m, Time.time + d, every));
        public void CancelInvoke() => Sim.invokes.RemoveAll(i => ReferenceEquals(i.Item1, this));
        public void CancelInvoke(string m) => Sim.invokes.RemoveAll(i => ReferenceEquals(i.Item1, this) && i.Item2 == m);
        public static void print(object o) => Debug.Log(o);
    }

    public enum ForceMode { Force, Acceleration, Impulse, VelocityChange }
    public class Rigidbody : Component
    {
        public Vector3 linearVelocity; public Vector3 velocity { get => linearVelocity; set => linearVelocity = value; }
        public float mass { get; set; } = 1; public bool useGravity { get; set; } = true; public bool isKinematic { get; set; }
        internal Vector3 acc;
        public Vector3 position { get => transform.position; set => transform.position = value; }
        public void AddForce(Vector3 f, ForceMode m = ForceMode.Force)
        {
            if (m == ForceMode.Impulse) linearVelocity += f / mass; else if (m == ForceMode.VelocityChange) linearVelocity += f;
            else acc += m == ForceMode.Force ? f / mass : f;
        }
        public void MovePosition(Vector3 p) => transform.position = p;
    }
    public class Collider : Component { public bool isTrigger { get; set; } public bool enabled { get; set; } = true; }
    public class BoxCollider : Collider { } public class SphereCollider : Collider { public float radius { get; set; } = 0.5f; }
    public class Collision { public Collider collider { get; internal set; } public GameObject gameObject => collider.gameObject; public Transform transform => collider.transform; }

    public class Camera : Behaviour { public static Camera main => GameObject.FindWithTag("MainCamera")?.GetComponent<Camera>(); public float fieldOfView { get; set; } = 60; public Color backgroundColor { get; set; } }
    /// Збереження: у тестах живе в пам'яті й зникає разом із тестом.
    public static class PlayerPrefs
    {
        internal static Dictionary<string, object> all = new Dictionary<string, object>();
        static T Get<T>(string k, T d) => all.TryGetValue(k, out var v) && v is T t ? t : d;
        public static void SetInt(string k, int v) => all[k] = v; public static int GetInt(string k, int d = 0) => Get(k, d);
        public static void SetFloat(string k, float v) => all[k] = v; public static float GetFloat(string k, float d = 0) => Get(k, d);
        public static void SetString(string k, string v) => all[k] = v; public static string GetString(string k, string d = "") => Get(k, d);
        public static bool HasKey(string k) => all.ContainsKey(k); public static void DeleteKey(string k) => all.Remove(k); public static void DeleteAll() => all.Clear(); public static void Save() { }
    }

    /// Керує «грою» в тестах: крок кадрів, клавіші, зіткнення.
    public static class Sim
    {
        internal static List<GameObject> objects = new List<GameObject>();
        internal static List<Coroutine> routines = new List<Coroutine>();
        internal static List<(Object, float)> kill = new List<(Object, float)>();
        internal static List<(MonoBehaviour, string, float, float)> invokes = new List<(MonoBehaviour, string, float, float)>();
        internal static bool running; static float fixedAcc;
        const BindingFlags All = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;

        public static void Reset()
        {
            objects = new List<GameObject>(); routines = new List<Coroutine>(); kill = new List<(Object, float)>(); invokes = new List<(MonoBehaviour, string, float, float)>();
            running = true; fixedAcc = 0; Time.time = Time.unscaledTime = 0; Time.deltaTime = Time.unscaledDeltaTime = 0; PlayerPrefs.all.Clear(); SceneManagement.SceneManager.Reset(); Time.frameCount = 0; Time.timeScale = 1; Time.fixedDeltaTime = 0.02f;
            Input.held.Clear(); Input.down.Clear(); Input.up.Clear(); Random.InitState(1);
        }
        internal static IEnumerable<Component> Comps() => objects.Where(o => !o.dead && o.activeInHierarchy).SelectMany(o => o.comps).Where(c => !c.dead);

        internal static MethodInfo Find(Type t, string n) { for (; t != null && t != typeof(MonoBehaviour); t = t.BaseType) { var m = t.GetMethod(n, All | BindingFlags.DeclaredOnly); if (m != null) return m; } return null; }
        internal static void Send(MonoBehaviour m, string n, object arg = null)
        {
            var f = Find(m.GetType(), n); if (f == null) return;
            object r;
            try { r = f.Invoke(m, f.GetParameters().Length == 0 ? null : new[] { arg }); }
            catch (TargetInvocationException e) { System.Runtime.ExceptionServices.ExceptionDispatchInfo.Capture(e.InnerException).Throw(); throw; }
            if (r is IEnumerator it) m.StartCoroutine(it);
        }
        internal static void Wake(MonoBehaviour m) { if (m.awoken) return; m.awoken = true; Send(m, "Awake"); if (Ok(m)) Send(m, "OnEnable"); }
        /// Об'єкт з'явився або зник разом із дітьми. Уперше ввімкнені скрипти лише тепер отримують Awake.
        internal static void Turn(GameObject g, bool on)
        {
            foreach (var m in g.comps.OfType<MonoBehaviour>().ToArray())
                if (on && !m.awoken) Wake(m); else if (m.awoken) { if (!on) m.StopAllCoroutines(); if (m.enabled) Send(m, on ? "OnEnable" : "OnDisable"); }
            foreach (var k in g.transform.kids.ToArray()) if (k.gameObject.activeSelf) Turn(k.gameObject, on);
        }
        static MonoBehaviour[] Live() => Comps().OfType<MonoBehaviour>().Where(m => m.enabled).ToArray();
        static bool Ok(MonoBehaviour m) => !m.dead && m.enabled && m.gameObject.activeInHierarchy;

        /// Прожити n кадрів по dt секунд.
        public static void Step(int n = 1, float dt = 0.1f) { for (int k = 0; k < n; k++) Frame(dt); }
        public static void Seconds(float s, float dt = 0.1f) => Step((int)MathF.Round(s / dt), dt);
        static void Frame(float dt)
        {
            Support.Guard.Tick();
            Time.deltaTime = dt * Time.timeScale; Time.time += Time.deltaTime; Time.unscaledDeltaTime = dt; Time.unscaledTime += dt; Time.frameCount++;
            foreach (var m in Live()) if (!m.started && Ok(m)) { m.started = true; Send(m, "Start"); }
            fixedAcc += Time.deltaTime;
            while (fixedAcc >= Time.fixedDeltaTime - 1e-6f)
            {
                fixedAcc -= Time.fixedDeltaTime;
                foreach (var m in Live()) if (Ok(m)) Send(m, "FixedUpdate");
                foreach (var b in Comps().OfType<Rigidbody>().ToArray())
                {
                    if (b.isKinematic) continue;
                    if (b.useGravity) b.linearVelocity += Vector3.down * 9.81f * Time.fixedDeltaTime;
                    b.linearVelocity += b.acc * Time.fixedDeltaTime; b.acc = Vector3.zero;
                    b.transform.position += b.linearVelocity * Time.fixedDeltaTime;
                }
                Resume(2);
            }
            foreach (var m in Live()) if (Ok(m) && m.started) Send(m, "Update");
            foreach (var i in invokes.ToArray())
                if (Time.time >= i.Item3 - 1e-4f && !i.Item1.dead)
                {
                    invokes.Remove(i); if (i.Item4 > 0) invokes.Add((i.Item1, i.Item2, i.Item3 + i.Item4, i.Item4));
                    Send(i.Item1, i.Item2);
                }
            Resume(0);
            foreach (var m in Live()) if (Ok(m) && m.started) Send(m, "LateUpdate");
            Resume(1);
            Input.down.Clear(); Input.up.Clear();
            Flush(); SceneManagement.SceneManager.Open();
        }
        static void Resume(int phase)
        {
            foreach (var c in routines.ToArray()) if (!c.done) { if (c.owner.dead || !c.owner.gameObject.activeInHierarchy) c.done = true; else if (c.phase == phase && Ready(c)) Advance(c); }
            routines.RemoveAll(c => c.done);
        }
        // Після yield return null корутина йде далі аж у наступному кадрі, навіть якщо почалася в цьому.
        static bool Ready(Coroutine c) => c.phase > 0 || Time.frameCount > c.frame && (c.wait != null ? c.wait.done : c.cond != null ? c.cond() : Time.time >= c.until - 1e-4f && Time.unscaledTime >= c.real - 1e-4f);
        internal static void Advance(Coroutine c)
        {
            c.wait = null; c.cond = null; c.until = c.real = 0; c.phase = 0; c.frame = Time.frameCount;
            if (!c.e.MoveNext()) { c.done = true; foreach (var o in routines.ToArray()) if (!o.done && ReferenceEquals(o.wait, c)) Advance(o); return; } // хто на неї чекав, іде далі одразу
            switch (c.e.Current)
            {
                case WaitForSeconds w: c.until = Time.time + w.s; break;
                case WaitForSecondsRealtime w: c.real = Time.unscaledTime + w.s; break;
                case WaitForEndOfFrame _: c.phase = 1; break;
                case WaitForFixedUpdate _: c.phase = 2; break;
                case Coroutine other: c.wait = other; break;
                case WaitUntil u: c.cond = u.f; break;
                case WaitWhile u: c.cond = () => !u.f(); break;
                case IEnumerator inner: c.wait = c.owner.StartCoroutine(inner); break;
            }
        }
        static void Flush()
        {
            foreach (var k in kill.ToArray())
            {
                if (Time.time < k.Item2 - 1e-4f) continue;
                kill.Remove(k); Kill(k.Item1);
            }
        }
        static void Bye(MonoBehaviour m) { if (!m.awoken) return; if (Ok(m)) Send(m, "OnDisable"); Send(m, "OnDestroy"); }
        internal static void Kill(Object o)
        {
            if (o is null || o.dead) return;
            if (o is GameObject g)
            {
                foreach (Transform t in g.transform.kids.ToArray()) Kill(t.gameObject);
                foreach (var m in g.comps.OfType<MonoBehaviour>().ToArray()) Bye(m);
                foreach (var c in g.comps) c.dead = true;
                g.transform.parent?.kids.Remove(g.transform); g.dead = true; objects.Remove(g);
            }
            else if (o is Component c) { if (c is MonoBehaviour m) Bye(m); c.dead = true; c.gameObject.comps.Remove(c); }
        }
        internal static Object Clone(Object src, Vector3? p, Quaternion? r, Transform parent)
        {
            if (src == null) throw new ArgumentException("The Object you want to instantiate is null.");
            if (src is ScriptableObject) return (Object)typeof(object).GetMethod("MemberwiseClone", All).Invoke(src, null);
            var from = src as GameObject ?? ((Component)src).gameObject;
            var go = CloneGo(from, null, p, r); go.name = from.name + "(Clone)";
            if (parent != null) go.transform.SetParent(parent, p != null); // без позиції копія лишається там само відносно нового батька
            if (go.activeInHierarchy) Turn(go, true);
            return src is GameObject ? go : go.comps[from.comps.IndexOf((Component)src)];
        }
        static GameObject CloneGo(GameObject from, Transform parent, Vector3? p, Quaternion? r)
        {
            var go = new GameObject(from.name) { tag = from.tag, activeSelf = from.activeSelf };
            var map = new Dictionary<object, object> { [from] = go, [from.transform] = go.transform };
            go.transform.localPosition = from.transform.localPosition; go.transform.localRotation = from.transform.localRotation; go.transform.localScale = from.transform.localScale;
            if (parent is null) { go.transform.position = p ?? from.transform.position; go.transform.rotation = r ?? from.transform.rotation; }
            else { var lp = go.transform.localPosition; var lr = go.transform.localRotation; go.transform.SetParent(parent); go.transform.localPosition = lp; go.transform.localRotation = lr; }
            foreach (var c in from.comps.Skip(1)) { var n = (Component)Activator.CreateInstance(c.GetType()); n.gameObject = go; go.comps.Add(n); map[c] = n; }
            foreach (var c in from.comps.Skip(1))
                for (var t = c.GetType(); t != null && t != typeof(MonoBehaviour) && t != typeof(Component); t = t.BaseType)
                    foreach (var f in t.GetFields(All | BindingFlags.DeclaredOnly))
                    {
                        if (f.IsInitOnly || !(f.IsPublic || t.Assembly == typeof(Sim).Assembly || f.GetCustomAttributesData().Any(a => a.AttributeType == typeof(SerializeField)))) continue;
                        var v = f.GetValue(c); f.SetValue(map[c], v != null && map.TryGetValue(v, out var mv) ? mv : v);
                    }
            foreach (var k in from.transform.kids.ToArray()) CloneGo(k.gameObject, go.transform, null, null);
            return go;
        }

        public static GameObject Make(string name, float x = 0, float y = 0, float z = 0) { var g = new GameObject(name); g.transform.position = new Vector3(x, y, z); return g; }
        public static void Hold(KeyCode k) { if (Input.held.Add(k)) Input.down.Add(k); }
        public static void Release(KeyCode k) { if (Input.held.Remove(k)) Input.up.Add(k); }
        public static void Press(KeyCode k) { Hold(k); Step(); Release(k); }
        static Collider Col(GameObject g) => g.GetComponent<Collider>() ?? g.AddComponent<BoxCollider>();
        public static void Trigger(GameObject a, GameObject b, string what = "OnTriggerEnter")
        {
            var ca = Col(a); var cb = Col(b);
            foreach (var m in a.comps.OfType<MonoBehaviour>().ToArray()) if (Ok(m)) Send(m, what, cb);
            foreach (var m in b.comps.OfType<MonoBehaviour>().ToArray()) if (Ok(m)) Send(m, what, ca);
            Flush();
        }
        public static void Hit(GameObject a, GameObject b)
        {
            var ca = Col(a); var cb = Col(b);
            foreach (var m in a.comps.OfType<MonoBehaviour>().ToArray()) if (Ok(m)) Send(m, "OnCollisionEnter", new Collision { collider = cb });
            foreach (var m in b.comps.OfType<MonoBehaviour>().ToArray()) if (Ok(m)) Send(m, "OnCollisionEnter", new Collision { collider = ca });
            Flush();
        }
        /// Записати приватне [SerializeField]-поле, як це робить інспектор.
        public static void Set(Component c, string field, object value)
        {
            for (var t = c.GetType(); t != null; t = t.BaseType)
            {
                var f = t.GetField(field, All | BindingFlags.DeclaredOnly);
                if (f == null) continue;
                if (!f.IsPublic && !f.GetCustomAttributesData().Any(a => a.AttributeType == typeof(SerializeField))) throw new Exception("Поле " + field + " не видно в інспекторі: зроби його public або [SerializeField]");
                f.SetValue(c, value is int i && f.FieldType == typeof(float) ? (float)i : value); return;
            }
            throw new Exception("У " + c.GetType().Name + " немає поля " + field);
        }
        /// Скільки разів відкривали сцену.
        public static int Loads => SceneManagement.SceneManager.loads;
        public static int Count(string name) => objects.Count(o => !o.dead && o.name.StartsWith(name));
    }
}

namespace UnityEngine.SceneManagement
{
    public struct Scene { public string name { get; internal set; } public int buildIndex { get; internal set; } }
    public static class SceneManager
    {
        static Scene now, next; static bool wait;
        internal static int loads;
        internal static void Reset() { now = new Scene { name = "SampleScene" }; wait = false; loads = 0; }
        public static Scene GetActiveScene() => now;
        public static void LoadScene(string name) { next = new Scene { name = name, buildIndex = name == now.name ? now.buildIndex : 0 }; wait = true; }
        public static void LoadScene(int index) { next = new Scene { name = index == now.buildIndex ? now.name : "Сцена " + index, buildIndex = index }; wait = true; }
        // Нова сцена відкривається наприкінці кадру: старі об'єкти зникають, крім тих, кого попросили лишити.
        internal static void Open()
        {
            if (!wait) return; wait = false; loads++; now = next;
            foreach (var g in System.Linq.Enumerable.ToArray(Sim.objects)) if (!g.keep && g.transform.parent == null) Sim.Kill(g);
        }
    }
}

namespace TMPro
{
    public class TMP_Text : UnityEngine.Behaviour { public string text { get; set; } = ""; public float fontSize { get; set; } = 36; public UnityEngine.Color color { get; set; } = UnityEngine.Color.white; public void SetText(string s) => text = s; }
    public class TextMeshProUGUI : TMP_Text { } public class TextMeshPro : TMP_Text { }
}

namespace UnityEngine.Events
{
    public class UnityEvent { event Action a; public void AddListener(Action x) => a += x; public void RemoveListener(Action x) => a -= x; public void Invoke() => a?.Invoke(); }
}
