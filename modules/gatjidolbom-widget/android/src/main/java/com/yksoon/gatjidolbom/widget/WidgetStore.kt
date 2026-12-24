package com.yksoon.gatjidolbom.widget

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONArray
import org.json.JSONObject

/**
 * 앱 ↔ 위젯 공유 저장소. 파일은 noBackupFilesDir(자동 백업 제외). 토큰은 Android Keystore 키(AES-GCM)로 암호화해 저장한다.
 * 토큰·세션 값은 로그에 남기지 않는다. 같은 프로세스(앱·위젯 receiver)에서만 접근하므로 동기화는 한 락으로 충분하다.
 */
object WidgetStore {
  private const val KEY_ALIAS = "gdb_widget_token_key"
  private val lock = Any()

  private fun file(c: Context, name: String) = File(c.noBackupFilesDir, "gdb_widget_$name")
  private fun read(c: Context, name: String): String? = synchronized(lock) { file(c, name).takeIf { it.exists() }?.readText() }
  private fun write(c: Context, name: String, value: String) = synchronized(lock) {
    val f = file(c, name)
    val tmp = File(f.parentFile, f.name + ".tmp")
    tmp.writeText(value)
    if (!tmp.renameTo(f)) { f.writeText(value); tmp.delete() }
  }
  private fun delete(c: Context, name: String) = synchronized(lock) { file(c, name).delete() }

  // --- 스냅샷·설정 ---
  fun saveSnapshot(c: Context, json: String) = write(c, "snapshot_v2.json", json)
  fun snapshot(c: Context): WSnapshot? = read(c, "snapshot_v2.json")?.let { WSnapshot.parse(it) }

  fun saveConfig(c: Context, url: String, key: String) = write(c, "config.json", JSONObject().put("url", url).put("key", key).toString())
  fun config(c: Context): Pair<String, String>? = read(c, "config.json")?.let {
    try { val o = JSONObject(it); o.getString("url") to o.getString("key") } catch (e: Exception) { null }
  }

  // --- 완료 캐시·숨김·일시 상태 ---
  fun saveDone(c: Context, d: DoneCache) = write(c, "done.json", JSONObject().put("date", d.date).put("atMs", d.atMs).put("doneIds", JSONArray(d.doneIds)).toString())
  fun done(c: Context): DoneCache? = read(c, "done.json")?.let {
    try { val o = JSONObject(it); val a = o.getJSONArray("doneIds"); DoneCache(o.getString("date"), o.getLong("atMs"), (0 until a.length()).map { i -> a.getString(i) }) } catch (e: Exception) { null }
  }

  fun hiddenIds(c: Context, date: String): Set<String> = read(c, "hidden.json")?.let {
    try { val o = JSONObject(it); if (o.getString("date") != date) emptySet() else o.getJSONArray("ids").let { a -> (0 until a.length()).map { i -> a.getString(i) }.toSet() } } catch (e: Exception) { emptySet() }
  } ?: emptySet()
  fun hide(c: Context, id: String, date: String) = write(c, "hidden.json", JSONObject().put("date", date).put("ids", JSONArray((hiddenIds(c, date) + id).toList())).toString())

  fun saveTransient(c: Context, t: Transient?) {
    if (t == null) delete(c, "transient.json")
    else write(c, "transient.json", JSONObject().put("kind", t.kind.name).put("itemId", t.itemId).put("title", t.title).put("atMs", t.atMs).toString())
  }
  fun transient(c: Context): Transient? = read(c, "transient.json")?.let {
    try { val o = JSONObject(it); Transient(TransientKind.valueOf(o.getString("kind")), o.getString("itemId"), o.getString("title"), o.getLong("atMs")) } catch (e: Exception) { null }
  }

  fun markCompletion(c: Context, atMs: Long) = write(c, "completion_at", atMs.toString())
  fun lastCompletionAt(c: Context): Long? = read(c, "completion_at")?.toLongOrNull()
  fun markRegistered(c: Context, atMs: Long) = write(c, "registered_at", atMs.toString())
  fun registeredAt(c: Context): Long? = read(c, "registered_at")?.toLongOrNull()

  // --- 토큰 (Keystore AES-GCM) ---
  private fun key(): SecretKey {
    val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (ks.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }
    val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    gen.init(
      KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .build(),
    )
    return gen.generateKey()
  }

  fun storeToken(c: Context, token: String) {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, key())
    val enc = cipher.doFinal(token.toByteArray(Charsets.UTF_8))
    write(c, "token.enc", Base64.encodeToString(cipher.iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(enc, Base64.NO_WRAP))
    delete(c, "registered_at")
  }

  fun readToken(c: Context): String? = try {
    val raw = read(c, "token.enc") ?: return null
    val (iv, data) = raw.split(":").let { Base64.decode(it[0], Base64.NO_WRAP) to Base64.decode(it[1], Base64.NO_WRAP) }
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
    String(cipher.doFinal(data), Charsets.UTF_8)
  } catch (e: Exception) {
    null
  }

  fun tokenHash(c: Context): String? = readToken(c)?.let {
    java.security.MessageDigest.getInstance("SHA-256").digest(it.toByteArray(Charsets.UTF_8)).joinToString("") { b -> "%02x".format(b) }
  }

  fun clearToken(c: Context) { delete(c, "token.enc"); delete(c, "registered_at") }

  /** 로그아웃·위조 응답(unauthorized): 가족 정보와 토큰을 모두 지운다. */
  fun clearAll(c: Context) {
    for (n in listOf("snapshot_v2.json", "done.json", "hidden.json", "transient.json", "completion_at")) delete(c, n)
    clearToken(c)
  }
}
