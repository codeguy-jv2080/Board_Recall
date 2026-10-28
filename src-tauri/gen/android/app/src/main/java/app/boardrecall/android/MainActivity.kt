package app.boardrecall.android
import android.os.Bundle
import android.view.View
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
class MainActivity : TauriActivity() {
  private var practiceWebView: WebView? = null
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, windowInsets ->
      val handled = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      val bars = windowInsets.getInsets(handled)
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      // Native padding keeps the whole WebView above system controls. Forward
      // zeroed bar insets to avoid double spacing while retaining keyboard updates.
      WindowInsetsCompat.Builder(windowInsets).setInsets(handled, Insets.NONE).build()
    }
    ViewCompat.requestApplyInsets(content)
  }
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    practiceWebView = webView
    if (!BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(false)
  }
  override fun onPause() {
    practiceWebView?.evaluateJavascript("window.dispatchEvent(new Event('board-recall-background'))", null)
    super.onPause()
  }
}
