import java.io.File
import org.gradle.api.DefaultTask
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.TaskAction
import org.gradle.process.ExecOperations
import javax.inject.Inject

// Compile and copy JNI libraries without requiring Windows symbolic-link privileges.
abstract class BuildTask : DefaultTask() {
  @get:Inject abstract val execOperations: ExecOperations
  @get:Input var rootDirRel: String? = null
  @get:Input var projectDir: String? = null
  @get:Input var target: String? = null
  @get:Input var release: Boolean? = null
  @TaskAction fun assemble() {
    val script = File(projectDir, "$rootDirRel/../scripts/build-android-native.ps1").canonicalPath
    execOperations.exec {
      executable("powershell.exe")
      args("-NoProfile", "-File", script, "-Target", requireNotNull(target))
      if (release != true) args("-DebugBuild")
    }.assertNormalExitValue()
  }
}
