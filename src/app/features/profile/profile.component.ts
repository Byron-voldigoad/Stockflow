import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../core/services/supabase.service';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './profile.component.html',
  styles: []
})
export class ProfileComponent implements OnInit {
  profileForm: FormGroup;
  passwordForm: FormGroup;
  isLoading = true;
  userEmail = '';
  userRole = '';
  avatarUrl: string | null = null;
  uploading = false;

  constructor(
    private fb: FormBuilder,
    private supabase: SupabaseService,
    private authService: AuthService
  ) {
    this.profileForm = this.fb.group({
      full_name: ['', [Validators.required, Validators.minLength(2)]]
    });

    this.passwordForm = this.fb.group({
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  async ngOnInit() {
    await this.loadProfile();
  }

  passwordMatchValidator(g: FormGroup) {
    return g.get('password')?.value === g.get('confirmPassword')?.value
      ? null : { mismatch: true };
  }

  async loadProfile() {
    this.isLoading = true;
    try {
      const user = this.authService.user;
      if (!user) return;

      this.userEmail = user.email || '';

      const { data, error } = await this.supabase.supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (data) {
        this.userRole = data.role;
        this.avatarUrl = data.avatar_url; // Load avatar
        this.profileForm.patchValue({
          full_name: data.full_name
        });
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      this.isLoading = false;
    }
  }

  async onFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    // Basic validation
    if (!file.type.match(/^image\//)) {
      alert('Veuillez sélectionner une image.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) { // 2MB
      alert('L\'image ne doit pas dépasser 2 Mo.');
      return;
    }

    await this.uploadAvatar(file);
  }

  async uploadAvatar(file: File) {
    this.uploading = true;
    try {
      const user = this.authService.user;
      if (!user) return;

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}-${Math.random()}.${fileExt}`;
      const filePath = `${fileName}`;

      // 1. Upload to Storage
      const { error: uploadError } = await this.supabase.supabase.storage
        .from('avatars')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // 2. Get Public URL
      const { data: { publicUrl } } = this.supabase.supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      // 3. Update Profile
      const { error: updateError } = await this.supabase.supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id);

      if (updateError) throw updateError;

      this.avatarUrl = publicUrl;
      alert('Avatar mis à jour !');
    } catch (error: any) {
      console.error('Error uploading avatar:', error);
      alert('Erreur lors de l\'upload: ' + (error.message || 'Inconnue'));
    } finally {
      this.uploading = false;
    }
  }

  async updateProfile() {
    if (this.profileForm.invalid) return;

    try {
      const user = this.authService.user;
      if (!user) return;

      const { error } = await this.supabase.supabase
        .from('profiles')
        .update({ full_name: this.profileForm.value.full_name })
        .eq('id', user.id);

      if (error) throw error;
      alert('Profil mis à jour avec succès !');
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Erreur lors de la mise à jour.');
    }
  }

  async updatePassword() {
    if (this.passwordForm.invalid) return;

    try {
      const { error } = await this.supabase.supabase.auth.updateUser({
        password: this.passwordForm.value.password
      });

      if (error) throw error;

      alert('Mot de passe mis à jour !');
      this.passwordForm.reset();
    } catch (error: any) {
      console.error('Error updating password:', error);
      alert('Erreur: ' + (error.message || 'Une erreur est survenue'));
    }
  }
}
